import type { Db } from "../data/types";
import * as ledgers from "../data/ledgers";
import * as members from "../data/members";
import { AppError } from "../errors";

// The ledger, if it belongs to this Coordinator. Another Coordinator's ledger reads as not found,
// the same as a missing one (CD-10, NFR-04).
export async function findOwnLedger(db: Db, accountId: string, ledgerId: string) {
  const ledger = await ledgers.findLedgerByIdAndCoordinator(db, ledgerId, accountId);
  if (!ledger) throw new AppError("LEDGER_NOT_FOUND", "Ledger not found.");
  return ledger;
}

// Tokens are 22 base64url characters (ADR-0005); anything else cannot be a link.
const TOKEN_FORMAT = /^[A-Za-z0-9_-]{22}$/;

// The member behind a personal link, with their ledger. An unknown or malformed token says nothing
// about any ledger or member (BR-41). The only credential for /api/links routes (CD-09).
export async function findLinkMember(db: Db, token: string) {
  if (!TOKEN_FORMAT.test(token)) throw new AppError("LINK_NOT_FOUND", "Link not found.");
  const member = await members.findMemberByLinkToken(db, token);
  if (!member) throw new AppError("LINK_NOT_FOUND", "Link not found.");
  return member;
}
