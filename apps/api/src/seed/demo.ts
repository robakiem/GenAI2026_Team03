import type { CreateExpenseBody } from "@babki/shared";
import type { ServiceContext } from "../context";
import { findAccountByEmail } from "../data/accounts";
import * as authService from "../services/auth.service";
import * as expenseService from "../services/expense.service";
import * as ledgerService from "../services/ledger.service";
import * as memberService from "../services/member.service";
import { getSettlement } from "../services/settlement.service";
import * as transferService from "../services/transfer.service";

// Demo data for a local database, so the app is not empty after the first `pnpm dev`.
// Written through the services, so it obeys the same rules as data entered in the UI.
// Not a secret: a public demo login for local runs, printed in the README.
const DEMO_PASS = "babki2026";
export const DEMO_ACCOUNT = { email: "demo@babki.app", password: DEMO_PASS };
export const DEMO_TRIPS = { open: "Карпати", settled: "Львів, вихідні", coordinatorOwes: "Одеса", lakes: "Шацькі озера" };

interface Trip {
  accountId: string;
  ledgerId: string;
  ids: Record<string, string>;
}

async function createTrip(ctx: ServiceContext, accountId: string, name: string, friends: string[]): Promise<Trip> {
  const { ledger, members } = await ledgerService.createLedger(ctx, { accountId, name, coordinatorName: "Оля" });
  const ids: Record<string, string> = { Оля: members[0].id };
  for (const friend of friends) {
    ids[friend] = (await memberService.addMember(ctx, { accountId, ledgerId: ledger.id, name: friend })).member.id;
  }
  await memberService.setPaymentDetails(ctx, {
    accountId,
    ledgerId: ledger.id,
    memberId: ids["Оля"],
    paymentDetails: "4441 1111 2222 3333 (Оля, monobank)",
  });
  return { accountId, ledgerId: ledger.id, ids };
}

async function addExpenses(ctx: ServiceContext, trip: Trip, expenses: CreateExpenseBody[]): Promise<void> {
  for (const body of expenses) {
    await expenseService.addExpense(ctx, { accountId: trip.accountId, ledgerId: trip.ledgerId, body });
  }
}

// Open trip: four friends, four expenses, nothing paid yet. The reference example of requirements 4.2.
async function seedCarpathians(ctx: ServiceContext, accountId: string): Promise<void> {
  const trip = await createTrip(ctx, accountId, DEMO_TRIPS.open, ["Макс", "Ірина", "Андрій"]);
  const { Оля: olia, Макс: max, Ірина: iryna, Андрій: andrii } = trip.ids;
  const all = [olia, max, iryna, andrii];
  await addExpenses(ctx, trip, [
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
  ]);
}

// Finished trip: every transfer goes to Оля, is reported and confirmed, and the trip is closed,
// so the app also shows the "fully settled" end state. Transfers: Макс → Оля 1200, Софія → Оля 2100.
async function seedLviv(ctx: ServiceContext, accountId: string): Promise<void> {
  const trip = await createTrip(ctx, accountId, DEMO_TRIPS.settled, ["Макс", "Софія"]);
  const { Оля: olia, Макс: max, Софія: sofia } = trip.ids;
  await addExpenses(ctx, trip, [
    { title: "Готель", amountKopecks: 450_000, payerId: olia, split: { mode: "EQUAL", participantIds: [olia, max, sofia] } },
    {
      title: "Вечеря на Ринку",
      amountKopecks: 120_000,
      payerId: olia,
      split: {
        mode: "PERCENTAGES",
        shares: [
          { memberId: olia, percentBp: 5000 },
          { memberId: max, percentBp: 2500 },
          { memberId: sofia, percentBp: 2500 },
        ],
      },
    },
    {
      title: "Квитки на потяг",
      amountKopecks: 90_000,
      payerId: max,
      split: {
        mode: "AMOUNTS",
        shares: [
          { memberId: olia, amountKopecks: 30_000 },
          { memberId: max, amountKopecks: 30_000 },
          { memberId: sofia, amountKopecks: 30_000 },
        ],
      },
    },
  ]);
  const input = { accountId, ledgerId: trip.ledgerId };
  const { transfers } = await getSettlement(ctx, input);
  for (const { fromMemberId, toMemberId, amountKopecks } of transfers) {
    const ref = { fromMemberId, toMemberId, amountKopecks };
    await transferService.reportPaidByCoordinator(ctx, { ...input, ref });
    await transferService.confirmByCoordinator(ctx, { ...input, ref });
  }
  await ledgerService.closeLedger(ctx, input);
}

// Open trip where the Coordinator is the one who owes: Оля → Ірина 2300, Дмитро → Ірина 1100.
// Ірина's payment details are filled in, so Оля can copy them and pay.
async function seedOdesa(ctx: ServiceContext, accountId: string): Promise<void> {
  const trip = await createTrip(ctx, accountId, DEMO_TRIPS.coordinatorOwes, ["Ірина", "Дмитро"]);
  const { Оля: olia, Ірина: iryna, Дмитро: dmytro } = trip.ids;
  const all = [olia, iryna, dmytro];
  await memberService.setPaymentDetails(ctx, {
    accountId,
    ledgerId: trip.ledgerId,
    memberId: iryna,
    paymentDetails: "5375 4141 0000 1234 (Ірина, ПриватБанк)",
  });
  await addExpenses(ctx, trip, [
    { title: "Квартира біля моря", amountKopecks: 600_000, payerId: iryna, split: { mode: "EQUAL", participantIds: all } },
    { title: "Морська прогулянка", amountKopecks: 150_000, payerId: dmytro, split: { mode: "EQUAL", participantIds: all } },
    { title: "Кава й круасани", amountKopecks: 30_000, payerId: olia, split: { mode: "EQUAL", participantIds: all } },
  ]);
}

// Another open trip like the Carpathians, with a percentage split instead of amounts.
// Transfers: Назар → Оля 1045, Катя → Оля 245, Тарас → Оля 1045.
async function seedLakes(ctx: ServiceContext, accountId: string): Promise<void> {
  const trip = await createTrip(ctx, accountId, DEMO_TRIPS.lakes, ["Назар", "Катя", "Тарас"]);
  const { Оля: olia, Назар: nazar, Катя: katia, Тарас: taras } = trip.ids;
  const all = [olia, nazar, katia, taras];
  await addExpenses(ctx, trip, [
    { title: "Будиночок біля озера", amountKopecks: 480_000, payerId: olia, split: { mode: "EQUAL", participantIds: all } },
    { title: "Пальне", amountKopecks: 130_000, payerId: nazar, split: { mode: "EQUAL", participantIds: all } },
    { title: "Шашлик і продукти", amountKopecks: 210_000, payerId: katia, split: { mode: "EQUAL", participantIds: [olia, nazar, katia] } },
    {
      title: "Катамаран",
      amountKopecks: 60_000,
      payerId: taras,
      split: {
        mode: "PERCENTAGES",
        shares: [
          { memberId: olia, percentBp: 4000 },
          { memberId: nazar, percentBp: 2000 },
          { memberId: katia, percentBp: 2000 },
          { memberId: taras, percentBp: 2000 },
        ],
      },
    },
  ]);
}

// Adds whatever is missing: the account, then each trip by name. A repeat run changes nothing.
export async function seedDemo(ctx: ServiceContext): Promise<{ created: string[] }> {
  const created: string[] = [];
  let accountId = (await findAccountByEmail(ctx.prisma, DEMO_ACCOUNT.email))?.id;
  if (!accountId) {
    accountId = (await authService.signUp(ctx, DEMO_ACCOUNT)).account.id;
    created.push(DEMO_ACCOUNT.email);
  }
  const existing = new Set((await ledgerService.listLedgers(ctx, accountId)).ledgers.map((l) => l.name));
  for (const [name, seed] of [
    [DEMO_TRIPS.open, seedCarpathians],
    [DEMO_TRIPS.settled, seedLviv],
    [DEMO_TRIPS.coordinatorOwes, seedOdesa],
    [DEMO_TRIPS.lakes, seedLakes],
  ] as const) {
    if (!existing.has(name)) {
      await seed(ctx, accountId);
      created.push(name);
    }
  }
  return { created };
}
