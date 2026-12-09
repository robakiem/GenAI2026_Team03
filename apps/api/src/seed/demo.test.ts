import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ServiceContext } from "../context";
import * as authService from "../services/auth.service";
import * as ledgerService from "../services/ledger.service";
import { getSettlement } from "../services/settlement.service";
import { createTestDb, type TestDb } from "../test/db";
import { DEMO_ACCOUNT, DEMO_TRIPS, seedDemo } from "./demo";

describe("demo seed", () => {
  let db: TestDb;
  let ctx: ServiceContext;
  beforeEach(() => {
    db = createTestDb();
    ctx = { prisma: db.prisma };
  });
  afterEach(() => db.cleanup());

  async function demoLedgers() {
    const { account } = await authService.signIn(ctx, DEMO_ACCOUNT);
    const { ledgers } = await ledgerService.listLedgers(ctx, account.id);
    const byName = (name: string) => ledgers.find((l) => l.name === name)!;
    return { accountId: account.id, ledgers, byName };
  }

  it("creates a demo account that can sign in, with an open and a settled trip", async () => {
    expect((await seedDemo(ctx)).created).toEqual([
      DEMO_ACCOUNT.email,
      DEMO_TRIPS.open,
      DEMO_TRIPS.settled,
      DEMO_TRIPS.coordinatorOwes,
      DEMO_TRIPS.lakes,
    ]);
    const { accountId, ledgers, byName } = await demoLedgers();
    expect(ledgers).toHaveLength(4);

    const open = await getSettlement(ctx, { accountId, ledgerId: byName(DEMO_TRIPS.open).id });
    expect(open.transfers.map((t) => t.amountKopecks).sort((a, b) => a - b)).toEqual([36_213, 135_262, 193_262]);
    expect(open.transfers.every((t) => t.state === "OPEN")).toBe(true);

    expect(byName(DEMO_TRIPS.settled).state).toBe("CLOSED");
    const settled = await getSettlement(ctx, { accountId, ledgerId: byName(DEMO_TRIPS.settled).id });
    expect(settled.fullySettled).toBe(true);
    expect(settled.transfers.map((t) => [t.amountKopecks, t.state])).toEqual(
      expect.arrayContaining([
        [120_000, "CONFIRMED"],
        [210_000, "CONFIRMED"],
      ]),
    );

    const owes = await getSettlement(ctx, { accountId, ledgerId: byName(DEMO_TRIPS.coordinatorOwes).id });
    const members = await ctx.prisma.member.findMany({ where: { ledgerId: byName(DEMO_TRIPS.coordinatorOwes).id } });
    const name = (id: string) => members.find((m) => m.id === id)?.name;
    expect(owes.transfers.map((t) => [name(t.fromMemberId), name(t.toMemberId), t.amountKopecks])).toEqual(
      expect.arrayContaining([
        ["Оля", "Ірина", 230_000],
        ["Дмитро", "Ірина", 110_000],
      ]),
    );

    const lakes = await getSettlement(ctx, { accountId, ledgerId: byName(DEMO_TRIPS.lakes).id });
    expect(lakes.transfers.map((t) => t.amountKopecks).sort((a, b) => a - b)).toEqual([24_500, 104_500, 104_500]);
  });

  it("does nothing on a second run", async () => {
    await seedDemo(ctx);
    expect((await seedDemo(ctx)).created).toEqual([]);
    expect(await ctx.prisma.ledger.count()).toBe(4);
  });

  it("adds a missing trip to an existing demo account", async () => {
    await seedDemo(ctx);
    const { byName } = await demoLedgers();
    await ctx.prisma.ledger.delete({ where: { id: byName(DEMO_TRIPS.settled).id } });
    expect((await seedDemo(ctx)).created).toEqual([DEMO_TRIPS.settled]);
  });
});
