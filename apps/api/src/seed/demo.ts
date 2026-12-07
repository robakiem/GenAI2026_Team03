import type { CreateExpenseBody } from "@babki/shared";
import type { ServiceContext } from "../context";
import { findAccountByEmail } from "../data/accounts";
import * as authService from "../services/auth.service";
import * as expenseService from "../services/expense.service";
import * as ledgerService from "../services/ledger.service";
import * as memberService from "../services/member.service";

// Demo data for a fresh local database, so the app is not empty after the first `pnpm dev`.
// Written through the services, so it obeys the same rules as data entered in the UI.
// Not a secret: a public demo login for local runs, printed in the README.
const DEMO_PASS = "babki2026";
export const DEMO_ACCOUNT = { email: "demo@babki.app", password: DEMO_PASS };

export async function seedDemo(ctx: ServiceContext): Promise<{ created: boolean }> {
  const existing = await findAccountByEmail(ctx.prisma, DEMO_ACCOUNT.email);
  if (existing) return { created: false };

  const { account } = await authService.signUp(ctx, DEMO_ACCOUNT);
  const accountId = account.id;
  const { ledger, members } = await ledgerService.createLedger(ctx, {
    accountId,
    name: "Карпати",
    coordinatorName: "Оля",
  });
  const ledgerId = ledger.id;
  const olia = members[0].id;
  const add = async (name: string) => (await memberService.addMember(ctx, { accountId, ledgerId, name })).member.id;
  const max = await add("Макс");
  const iryna = await add("Ірина");
  const andrii = await add("Андрій");
  await memberService.setPaymentDetails(ctx, {
    accountId,
    ledgerId,
    memberId: olia,
    paymentDetails: "4441 1111 2222 3333 (Оля, monobank)",
  });

  const all = [olia, max, iryna, andrii];
  const expenses: CreateExpenseBody[] = [
    { title: "Оренда будиночка", amountKopecks: 600_000, payerId: olia, split: { mode: "EQUAL", participantIds: all } },
    { title: "Продукти", amountKopecks: 185_050, payerId: max, split: { mode: "EQUAL", participantIds: all } },
    { title: "Таксі", amountKopecks: 42_000, payerId: iryna, split: { mode: "EQUAL", participantIds: [olia, iryna, andrii] } },
    {
      title: "Фунікулер",
      amountKopecks: 90_000,
      payerId: andrii,
      split: {
        mode: "AMOUNTS",
        shares: [
          { memberId: olia, amountKopecks: 25_000 },
          { memberId: max, amountKopecks: 25_000 },
          { memberId: iryna, amountKopecks: 25_000 },
          { memberId: andrii, amountKopecks: 15_000 },
        ],
      },
    },
  ];
  for (const body of expenses) {
    await expenseService.addExpense(ctx, { accountId, ledgerId, body });
  }
  return { created: true };
}
