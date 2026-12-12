import { createDb, users } from "@app/db";
import { eq } from "drizzle-orm";
import { createCredentialUser } from "./auth";

const SEED_USER = {
  email: "dev@getferry.eu",
  name: "Dev User",
  password: "password123",
};

const db = createDb(process.env.DATABASE_URL!);
const [existing] = await db
  .select({ id: users.id })
  .from(users)
  .where(eq(users.email, SEED_USER.email));
if (existing) console.log(`seed: ${SEED_USER.email} already exists`);
else {
  await createCredentialUser(SEED_USER);
  console.log(`seed: created ${SEED_USER.email} / ${SEED_USER.password}`);
}
process.exit(0);
