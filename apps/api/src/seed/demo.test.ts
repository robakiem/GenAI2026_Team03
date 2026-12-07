import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ServiceContext } from "../context";
import * as authService from "../services/auth.service";
import * as ledgerService from "../services/ledger.service";
import { getSettlement } from "../services/settlement.service";
import { createTestDb, type TestDb } from "../test/db";
import { DEMO_ACCOUNT, seedDemo } from "./demo";

describe("demo seed", () => {
  let db: TestDb;
  let ctx: ServiceContext;
  beforeEach(() => {
    db = createTestDb();
    ctx = { prisma: db.prisma };
  });
  afterEach(() => db.cleanup());

  it("creates a demo account with the Carpathians trip, and the account can sign in", async () => {
    expect(await seedDemo(ctx)).toEqual({ created: true });
    const { account } = await authService.signIn(ctx, DEMO_ACCOUNT);
    const { ledgers } = await ledgerService.listLedgers(ctx, account.id);
    expect(ledgers).toHaveLength(1);
    const settlement = await getSettlement(ctx, { accountId: account.id, ledgerId: ledgers[0].id });
    expect(settlement.transfers.map((t) => t.amountKopecks).sort((a, b) => a - b)).toEqual([36_213, 135_262, 193_262]);
  });

  it("does nothing on a second run", async () => {
    await seedDemo(ctx);
    expect(await seedDemo(ctx)).toEqual({ created: false });
    expect(await ctx.prisma.ledger.count()).toBe(1);
  });
});
