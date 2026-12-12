import type { MiddlewareHandler } from "hono";
import { auth } from "./auth";

/** Same check as the project routes: answers 401 without a session, otherwise sets `userId`. */
export const requireUser: MiddlewareHandler<{ Variables: { userId: string } }> = async (c, next) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) return c.json({ message: "Not signed in" }, 401);
  c.set("userId", session.user.id);
  await next();
};
