import type { Db } from "./types";

export function insertLedger(db: Db, data: { name: string; coordinatorId: string }) {
  return db.ledger.create({ data });
}

export function listLedgersByCoordinator(db: Db, coordinatorId: string) {
  return db.ledger.findMany({ where: { coordinatorId }, orderBy: { createdAt: "asc" } });
}

export function findLedgerByIdAndCoordinator(db: Db, id: string, coordinatorId: string) {
  return db.ledger.findFirst({ where: { id, coordinatorId } });
}

// EP-17: mark the ledger closed, only if it was still open. Returns the number of rows changed, so
// a repeat close answers changed:false without moving `closedAt` (contracts 2.5).
export async function closeLedgerIfOpen(db: Db, id: string): Promise<number> {
  const { count } = await db.ledger.updateMany({ where: { id, closedAt: null }, data: { closedAt: new Date() } });
  return count;
}
