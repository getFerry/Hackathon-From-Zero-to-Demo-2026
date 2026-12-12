import { createDb } from "@app/db";

// one pool for the whole api (auth, routes, seed)
export const db = createDb(process.env.DATABASE_URL!);
