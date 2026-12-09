import { prisma } from "../data/db";
import { DEMO_ACCOUNT, seedDemo } from "./demo";

// `pnpm db:seed`: add the demo account and trips that are not in the local database yet.
const { created } = await seedDemo({ prisma });
console.log(
  created.length > 0
    ? `Demo data added: ${created.join(", ")}. Sign in as ${DEMO_ACCOUNT.email} / ${DEMO_ACCOUNT.password}`
    : `Demo data already present (${DEMO_ACCOUNT.email}), nothing to do.`,
);
await prisma.$disconnect();
