import { prisma } from "../data/db";
import { DEMO_ACCOUNT, seedDemo } from "./demo";

// `pnpm db:seed`: fill the local database with the demo trip (skipped if it is already there).
const { created } = await seedDemo({ prisma });
console.log(
  created
    ? `Demo data added. Sign in as ${DEMO_ACCOUNT.email} / ${DEMO_ACCOUNT.password}`
    : `Demo data already present (${DEMO_ACCOUNT.email}), nothing to do.`,
);
await prisma.$disconnect();
