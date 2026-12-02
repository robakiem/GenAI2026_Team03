import type { TransferActionResponse, TransferRef } from "@babki/shared";
import type { ServiceContext } from "../context";
import type { Ledger } from "../data/generated/client";
import { isUniqueViolation } from "../data/prisma-error";
import * as members from "../data/members";
import * as transfers from "../data/transfers";
import type { Db } from "../data/types";
import { AppError } from "../errors";
import { findLinkMember, findOwnLedger } from "./guards";
import { toSavedTransferDto } from "./mappers";
import { loadSettlement } from "./settlement.service";

// A transfer is addressed by (payer, receiver, amount the client saw), not by id (ADR-0006, CD-04).
// The current list is the saved rows if any, otherwise the freshly proposed ones. A pair that is
// gone, or whose amount no longer matches, means the page was stale → 409 STALE_TRANSFER (BR-26).
function resolveMatch(transferList: readonly ReturnedTransfer[], ref: TransferRef): ReturnedTransfer {
  const match = transferList.find((t) => t.fromMemberId === ref.fromMemberId && t.toMemberId === ref.toMemberId);
  if (!match) throw new AppError("STALE_TRANSFER", "This transfer is no longer in the list; reload it.");
  if (match.amountKopecks !== ref.amountKopecks) {
    throw new AppError("STALE_TRANSFER", "The transfer amount changed; reload the list.", {
      amountKopecks: match.amountKopecks,
    });
  }
  return match;
}

type ReturnedTransfer = Awaited<ReturnType<typeof loadSettlement>>["transfers"][number];

// EP-15 / EP-19 (US-054). OPEN → REPORTED_PAID; a repeat answers changed:false (CD-05). The first
// report on a ledger with no saved transfers saves the whole proposed list as OPEN, then moves this
// one, all in the caller's transaction (A-06). This freezes expenses from now on (BR-36).
async function reportPaidCore(
  db: Db,
  ledger: Ledger,
  ref: TransferRef,
  via: "PAYER_LINK" | "COORDINATOR",
): Promise<TransferActionResponse> {
  const settlement = await loadSettlement(db, ledger);
  const match = resolveMatch(settlement.transfers, ref);

  if (settlement.source === "PROPOSED") {
    try {
      await transfers.insertProposedTransfers(db, ledger.id, settlement.transfers);
    } catch (error) {
      // A concurrent first report saved the list first; proceed against those rows.
      if (!isUniqueViolation(error)) throw error;
    }
  } else if (match.state !== "OPEN") {
    // Already reported or confirmed: a late double click is a repeat, not a conflict (CD-05).
    return { transfer: match, changed: false };
  }

  const saved = await transfers.findTransferByPair(db, ledger.id, ref.fromMemberId, ref.toMemberId);
  if (!saved) throw new AppError("STALE_TRANSFER", "This transfer is no longer in the list; reload it.");
  const changed = (await transfers.markTransferReportedPaid(db, saved.id, via)) > 0;
  const fresh = await transfers.findTransferByPair(db, ledger.id, ref.fromMemberId, ref.toMemberId);
  return { transfer: toSavedTransferDto(fresh ?? saved), changed };
}

// EP-16 / EP-20 (US-058). REPORTED_PAID → CONFIRMED; a repeat answers changed:false. An OPEN or
// still-proposed transfer cannot be confirmed (409 INVALID_STATE, CD-06) and nothing is written.
// `assertReceiver` runs after the pair is resolved and before the state check (contracts 2.3 order).
async function confirmCore(
  db: Db,
  ledger: Ledger,
  ref: TransferRef,
  via: "RECEIVER_LINK" | "COORDINATOR",
  assertReceiver?: (toMemberId: string) => void,
): Promise<TransferActionResponse> {
  const settlement = await loadSettlement(db, ledger);
  const match = resolveMatch(settlement.transfers, ref);
  assertReceiver?.(match.toMemberId);

  if (settlement.source === "PROPOSED" || match.state === "OPEN") {
    throw new AppError("INVALID_STATE", "An open transfer cannot be confirmed before it is reported as paid.");
  }
  if (match.state === "CONFIRMED") return { transfer: match, changed: false };

  const changed = (await transfers.markTransferConfirmed(db, match.id as string, via)) > 0;
  const fresh = await transfers.findTransferByPair(db, ledger.id, ref.fromMemberId, ref.toMemberId);
  return { transfer: toSavedTransferDto(fresh ?? (await requireSaved(db, ledger.id, ref))), changed };
}

async function requireSaved(db: Db, ledgerId: string, ref: TransferRef) {
  const saved = await transfers.findTransferByPair(db, ledgerId, ref.fromMemberId, ref.toMemberId);
  if (!saved) throw new AppError("STALE_TRANSFER", "This transfer is no longer in the list; reload it.");
  return saved;
}

// EP-15: the Coordinator reports on behalf of any payer (contracts 2.5).
export function reportPaidByCoordinator(
  ctx: ServiceContext,
  input: { accountId: string; ledgerId: string; ref: TransferRef },
): Promise<TransferActionResponse> {
  return ctx.prisma.$transaction(async (tx) => {
    const ledger = await findOwnLedger(tx, input.accountId, input.ledgerId);
    return reportPaidCore(tx, ledger, input.ref, "COORDINATOR");
  });
}

// EP-16: the Coordinator confirms only a transfer they themselves receive, else NOT_THE_RECEIVER.
export function confirmByCoordinator(
  ctx: ServiceContext,
  input: { accountId: string; ledgerId: string; ref: TransferRef },
): Promise<TransferActionResponse> {
  return ctx.prisma.$transaction(async (tx) => {
    const ledger = await findOwnLedger(tx, input.accountId, input.ledgerId);
    const coordinator = (await members.listMembersByLedger(tx, ledger.id)).find((m) => m.isCoordinator);
    const assertReceiver = (toMemberId: string) => {
      if (toMemberId !== coordinator?.id) {
        throw new AppError("NOT_THE_RECEIVER", "Only the receiver can confirm a transfer.");
      }
    };
    return confirmCore(tx, ledger, input.ref, "COORDINATOR", assertReceiver);
  });
}

// EP-19: the payer reports from their own link; another member's transfer is NOT_THE_PAYER.
export function reportPaidViaLink(ctx: ServiceContext, token: string, ref: TransferRef): Promise<TransferActionResponse> {
  return ctx.prisma.$transaction(async (tx) => {
    const me = await findLinkMember(tx, token);
    if (ref.fromMemberId !== me.id) throw new AppError("NOT_THE_PAYER", "Only the payer can report this transfer as paid.");
    return reportPaidCore(tx, me.ledger, ref, "PAYER_LINK");
  });
}

// EP-20: the receiver confirms from their own link. A payer confirming their own transfer sends a
// toMemberId that is not theirs, so it reads as NOT_THE_RECEIVER (BR-32).
export function confirmViaLink(ctx: ServiceContext, token: string, ref: TransferRef): Promise<TransferActionResponse> {
  return ctx.prisma.$transaction(async (tx) => {
    const me = await findLinkMember(tx, token);
    if (ref.toMemberId !== me.id) throw new AppError("NOT_THE_RECEIVER", "Only the receiver can confirm a transfer.");
    return confirmCore(tx, me.ledger, ref, "RECEIVER_LINK");
  });
}
