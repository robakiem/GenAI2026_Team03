import { memberBreakdown } from "@babki/shared";
import type { MemberPage } from "@babki/shared";
import type { ServiceContext } from "../context";
import { findLinkMember } from "./guards";
import { loadSettlement } from "./settlement.service";

// EP-18 (US-009, US-030, US-050): only what belongs to the owner of the token (BR-40).
// An unknown token says nothing about any ledger or member (BR-41).
export async function getMemberPage(ctx: ServiceContext, token: string): Promise<MemberPage> {
  const me = await findLinkMember(ctx.prisma, token);

  const settlement = await loadSettlement(ctx.prisma, me.ledger);
  const byId = new Map(settlement.members.map((member) => [member.id, member]));
  const nameOf = (id: string) => byId.get(id)?.name ?? "";

  return {
    ledger: { name: me.ledger.name, state: settlement.ledgerState, fullySettled: settlement.fullySettled },
    // The viewer's own id lets their link build the EP-19/EP-20 body; it reveals nothing about
    // other members (BR-40). Adaptation beyond contracts 2.4.
    member: { id: me.id, name: me.name },
    youPay: settlement.transfers
      .filter((transfer) => transfer.fromMemberId === me.id)
      .map((transfer) => ({
        toMemberId: transfer.toMemberId,
        toName: nameOf(transfer.toMemberId),
        amountKopecks: transfer.amountKopecks,
        state: transfer.state,
        reportedVia: transfer.reportedVia,
        // The payer sees the receiver's details to copy them (BR-43).
        paymentDetails: byId.get(transfer.toMemberId)?.paymentDetails ?? null,
      })),
    youReceive: settlement.transfers
      .filter((transfer) => transfer.toMemberId === me.id)
      .map((transfer) => ({
        fromMemberId: transfer.fromMemberId,
        fromName: nameOf(transfer.fromMemberId),
        amountKopecks: transfer.amountKopecks,
        state: transfer.state,
        reportedVia: transfer.reportedVia,
      })),
    breakdown: memberBreakdown(me.id, settlement.expenses),
  };
}
