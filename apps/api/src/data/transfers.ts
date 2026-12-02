import type { ReportedVia, ConfirmedVia } from "./generated/client";
import type { Db } from "./types";

// The ledgers, among the given ones, that already have saved transfers: settlement has started
// (contracts 1.9, CD-03). The single answer to "does this ledger have transfers?".
export async function ledgerIdsWithTransfers(db: Db, ledgerIds: string[]): Promise<Set<string>> {
  const rows = await db.transfer.findMany({
    where: { ledgerId: { in: ledgerIds } },
    select: { ledgerId: true },
    distinct: ["ledgerId"],
  });
  return new Set(rows.map((row) => row.ledgerId));
}

// Saved transfers of a ledger. The BigInt amount (CD-14) becomes a plain number here, before it
// reaches a service; it is always below 2^53 (500 × 99 999 999 kopecks).
export async function listTransfersByLedger(db: Db, ledgerId: string) {
  const rows = await db.transfer.findMany({ where: { ledgerId } });
  return rows.map((row) => ({ ...row, amountKopecks: Number(row.amountKopecks) }));
}

export type SavedTransfer = Awaited<ReturnType<typeof listTransfersByLedger>>[number];

// One saved transfer, addressed by the natural key (contracts 2.3, CD-04). `null` if the pair has
// no saved row. BigInt amount (CD-14) → number before it leaves this layer.
export async function findTransferByPair(db: Db, ledgerId: string, fromMemberId: string, toMemberId: string) {
  const row = await db.transfer.findUnique({
    where: { ledgerId_fromMemberId_toMemberId: { ledgerId, fromMemberId, toMemberId } },
  });
  return row ? { ...row, amountKopecks: Number(row.amountKopecks) } : null;
}

// The first "reported paid" saves the whole proposed list as OPEN in one transaction (A-06,
// contracts 2.3). The @@unique([ledgerId, fromMemberId, toMemberId]) makes a concurrent first mark
// fail with P2002, so the list is written at most once.
export async function insertProposedTransfers(
  db: Db,
  ledgerId: string,
  list: readonly { fromMemberId: string; toMemberId: string; amountKopecks: number }[],
): Promise<void> {
  for (const transfer of list) {
    await db.transfer.create({
      data: {
        ledgerId,
        fromMemberId: transfer.fromMemberId,
        toMemberId: transfer.toMemberId,
        amountKopecks: BigInt(transfer.amountKopecks),
      },
    });
  }
}

// Conditional forward-only transition OPEN → REPORTED_PAID (ADR-0006). Returns the number of rows
// moved: 0 when the transfer was already reported or confirmed, so the caller answers changed:false.
export async function markTransferReportedPaid(db: Db, id: string, via: ReportedVia): Promise<number> {
  const { count } = await db.transfer.updateMany({
    where: { id, state: "OPEN" },
    data: { state: "REPORTED_PAID", reportedVia: via, reportedAt: new Date() },
  });
  return count;
}

// Conditional forward-only transition REPORTED_PAID → CONFIRMED (ADR-0006). 0 rows when it was not
// reported yet (the caller checks state first and returns INVALID_STATE) or already confirmed.
export async function markTransferConfirmed(db: Db, id: string, via: ConfirmedVia): Promise<number> {
  const { count } = await db.transfer.updateMany({
    where: { id, state: "REPORTED_PAID" },
    data: { state: "CONFIRMED", confirmedVia: via, confirmedAt: new Date() },
  });
  return count;
}
