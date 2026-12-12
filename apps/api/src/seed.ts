import { users } from "@app/db";
import { eq } from "drizzle-orm";
import { createCredentialUser } from "./auth";
import { db } from "./db";

const SEED_USER = {
  email: "dev@portus.dev",
  name: "Dev User",
  password: "password123",
};

// the seed user has a well-known password
if (process.env.NODE_ENV === "production") throw new Error("Refusing to seed a production database");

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
