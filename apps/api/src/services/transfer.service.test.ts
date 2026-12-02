import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ServiceContext } from "../context";
import { AppError } from "../errors";
import { addCarpathiansExpenses, createTrip, type Trip } from "../test/carpathians";
import { createTestDb, type TestDb } from "../test/db";
import * as expenseService from "./expense.service";
import * as ledgerService from "./ledger.service";
import { getSettlement } from "./settlement.service";
import * as transferService from "./transfer.service";

// The Carpathians transfers of requirements 4.2, all received by Olia (the Coordinator).
let db: TestDb;
let trip: Trip;
const ctx = (): ServiceContext => ({ prisma: db.prisma });
const MAX = () => ({ fromMemberId: trip.max, toMemberId: trip.olia, amountKopecks: 36_213 });
const IRYNA = () => ({ fromMemberId: trip.iryna, toMemberId: trip.olia, amountKopecks: 193_262 });
const ANDRII = () => ({ fromMemberId: trip.andrii, toMemberId: trip.olia, amountKopecks: 135_262 });

beforeEach(async () => {
  db = createTestDb();
  trip = await createTrip(ctx());
  await addCarpathiansExpenses(ctx(), trip);
});
afterEach(async () => {
  await db.cleanup();
});

const settle = () => getSettlement(ctx(), { accountId: trip.accountId, ledgerId: trip.ledgerId });
const coord = (ref: ReturnType<typeof MAX>, action: "report" | "confirm") =>
  action === "report"
    ? transferService.reportPaidByCoordinator(ctx(), { accountId: trip.accountId, ledgerId: trip.ledgerId, ref })
    : transferService.confirmByCoordinator(ctx(), { accountId: trip.accountId, ledgerId: trip.ledgerId, ref });

async function expectError(promise: Promise<unknown>): Promise<AppError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof AppError) return error;
    throw error;
  }
  throw new Error("expected an AppError to be thrown");
}

describe("Report paid (US-054, EP-15 / EP-19)", () => {
  it("Max reports that he paid Olia", async () => {
    const res = await transferService.reportPaidViaLink(ctx(), trip.tokens.max, MAX());
    expect(res.changed).toBe(true);
    expect(res.transfer).toMatchObject({ state: "REPORTED_PAID", reportedVia: "PAYER_LINK" });

    // The first mark saved the whole list as Open; only Max's moved (A-06).
    const after = await settle();
    expect(after.source).toBe("SAVED");
    expect(after.ledgerState).toBe("SETTLING");
    const byFrom = Object.fromEntries(after.transfers.map((t) => [t.fromMemberId, t.state]));
    expect(byFrom[trip.max]).toBe("REPORTED_PAID");
    expect(byFrom[trip.iryna]).toBe("OPEN");
    expect(byFrom[trip.andrii]).toBe("OPEN");
  });

  it("the Coordinator marks a transfer as paid on behalf of the payer", async () => {
    const res = await coord(MAX(), "report");
    expect(res.transfer).toMatchObject({ state: "REPORTED_PAID", reportedVia: "COORDINATOR" });
  });

  it("a repeat mark changes nothing and does not duplicate", async () => {
    await transferService.reportPaidViaLink(ctx(), trip.tokens.max, MAX());
    const again = await transferService.reportPaidViaLink(ctx(), trip.tokens.max, MAX());
    expect(again.changed).toBe(false);
    expect(again.transfer.state).toBe("REPORTED_PAID");
    expect(await db.prisma.transfer.count({ where: { ledgerId: trip.ledgerId } })).toBe(3);
  });

  it("A payer cannot mark someone else's transfer", async () => {
    const error = await expectError(transferService.reportPaidViaLink(ctx(), trip.tokens.max, IRYNA()));
    expect(error.code).toBe("NOT_THE_PAYER");
    expect((await settle()).source).toBe("PROPOSED"); // nothing saved
  });

  it("a stale amount is refused and nothing is saved", async () => {
    const error = await expectError(coord({ ...MAX(), amountKopecks: 1 }, "report"));
    expect(error.code).toBe("STALE_TRANSFER");
    expect(error.params).toMatchObject({ amountKopecks: 36_213 });
    expect((await settle()).source).toBe("PROPOSED");
  });

  it("Expenses are frozen after the first mark", async () => {
    await transferService.reportPaidViaLink(ctx(), trip.tokens.max, MAX());
    const error = await expectError(
      expenseService.addExpense(ctx(), {
        accountId: trip.accountId,
        ledgerId: trip.ledgerId,
        body: { title: "Late", amountKopecks: 100, payerId: trip.olia, split: { mode: "EQUAL", participantIds: [trip.olia] } },
      }),
    );
    expect(error.code).toBe("SETTLEMENT_STARTED");
  });
});

describe("Confirm receipt (US-058, EP-16 / EP-20)", () => {
  const report = () => transferService.reportPaidViaLink(ctx(), trip.tokens.max, MAX());

  it("Olia confirms Max's payment", async () => {
    await report();
    const res = await transferService.confirmViaLink(ctx(), trip.tokens.olia, MAX());
    expect(res.changed).toBe(true);
    expect(res.transfer).toMatchObject({ state: "CONFIRMED", confirmedVia: "RECEIVER_LINK" });
  });

  it("the Coordinator confirms as the receiver", async () => {
    await report();
    const res = await coord(MAX(), "confirm");
    expect(res.transfer).toMatchObject({ state: "CONFIRMED", confirmedVia: "COORDINATOR" });
  });

  it("An Open transfer cannot be confirmed", async () => {
    await report(); // saves the list; Iryna's stays Open
    const error = await expectError(transferService.confirmViaLink(ctx(), trip.tokens.olia, IRYNA()));
    expect(error.code).toBe("INVALID_STATE");
  });

  it("confirming before any mark is refused and writes nothing (CD-06)", async () => {
    const error = await expectError(coord(MAX(), "confirm"));
    expect(error.code).toBe("INVALID_STATE");
    expect((await settle()).source).toBe("PROPOSED");
  });

  it("A payer cannot confirm their own transfer", async () => {
    await report();
    const error = await expectError(transferService.confirmViaLink(ctx(), trip.tokens.max, MAX()));
    expect(error.code).toBe("NOT_THE_RECEIVER");
  });

  it("a repeat confirmation changes nothing", async () => {
    await report();
    await transferService.confirmViaLink(ctx(), trip.tokens.olia, MAX());
    const again = await transferService.confirmViaLink(ctx(), trip.tokens.olia, MAX());
    expect(again.changed).toBe(false);
    expect(again.transfer.state).toBe("CONFIRMED");
  });
});

describe("Close the trip (US-063, EP-17)", () => {
  const close = () => ledgerService.closeLedger(ctx(), { accountId: trip.accountId, ledgerId: trip.ledgerId });
  const reportAndConfirm = async (ref: ReturnType<typeof MAX>, token: string) => {
    await transferService.reportPaidViaLink(ctx(), token, ref);
    await transferService.confirmViaLink(ctx(), trip.tokens.olia, ref);
  };

  it("a ledger can be closed; closing is idempotent", async () => {
    const first = await close();
    expect(first.changed).toBe(true);
    expect(first.ledger.state).toBe("CLOSED");
    const again = await close();
    expect(again.changed).toBe(false);
    expect(again.ledger.state).toBe("CLOSED");
  });

  it("All transfers confirmed, then the trip is closed → fully settled", async () => {
    await reportAndConfirm(MAX(), trip.tokens.max);
    await reportAndConfirm(IRYNA(), trip.tokens.iryna);
    await reportAndConfirm(ANDRII(), trip.tokens.andrii);
    await close();
    const after = await settle();
    expect(after.ledgerState).toBe("CLOSED");
    expect(after.fullySettled).toBe(true);
  });

  it("The trip is closed with unconfirmed transfers → not fully settled", async () => {
    await transferService.reportPaidViaLink(ctx(), trip.tokens.max, MAX());
    await close();
    expect((await settle()).fullySettled).toBe(false);
  });

  it("a receiver can still confirm after the trip is closed (BR-45)", async () => {
    await transferService.reportPaidViaLink(ctx(), trip.tokens.max, MAX());
    await close();
    const res = await transferService.confirmViaLink(ctx(), trip.tokens.olia, MAX());
    expect(res.transfer.state).toBe("CONFIRMED");
  });
});
