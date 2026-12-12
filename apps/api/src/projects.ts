import { projects } from "@app/db";
import { createProjectDto, updateProjectDto, type ProjectDto } from "@app/dto";
import { and, desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { auth } from "./auth";
import { db } from "./db";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const toDto = ({ ownerId: _owner, ...row }: typeof projects.$inferSelect): ProjectDto => ({
  ...row,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

/** Every route is scoped to the signed-in user: someone else's project is a 404. */
export const projectRoutes = new Hono<{ Variables: { userId: string } }>();

projectRoutes.use("*", async (c, next) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) return c.json({ message: "Not signed in" }, 401);
  c.set("userId", session.user.id);
  await next();
});

projectRoutes.get("/", async (c) => {
  const rows = await db
    .select()
    .from(projects)
    .where(eq(projects.ownerId, c.get("userId")))
    .orderBy(desc(projects.createdAt));
  return c.json(rows.map(toDto));
});

projectRoutes.post("/", async (c) => {
  const parsed = createProjectDto.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    const errors = Object.fromEntries(
      Object.entries(parsed.error.flatten().fieldErrors).map(([field, messages]) => [field, messages?.[0] ?? "Invalid"]),
    );
    return c.json({ message: "Check the highlighted fields", errors }, 400);
  }
  const [row] = await db
    .insert(projects)
    .values({ ...parsed.data, ownerId: c.get("userId") })
    .returning();
  return c.json(toDto(row!), 201);
});

projectRoutes.get("/:id", async (c) => {
  const id = c.req.param("id");
  const [row] = UUID.test(id)
    ? await db
        .select()
        .from(projects)
        .where(and(eq(projects.id, id), eq(projects.ownerId, c.get("userId"))))
    : [];
  return row ? c.json(toDto(row)) : c.json({ message: "Project not found" }, 404);
});

projectRoutes.patch("/:id", async (c) => {
  const id = c.req.param("id");
  const parsed = updateProjectDto.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ message: "Invalid update" }, 400);
  const [row] = UUID.test(id)
    ? await db
        .update(projects)
        .set(parsed.data)
        .where(and(eq(projects.id, id), eq(projects.ownerId, c.get("userId"))))
        .returning()
    : [];
  return row ? c.json(toDto(row)) : c.json({ message: "Project not found" }, 404);
});

projectRoutes.delete("/:id", async (c) => {
  const id = c.req.param("id");
  const [row] = UUID.test(id)
    ? await db
        .delete(projects)
        .where(and(eq(projects.id, id), eq(projects.ownerId, c.get("userId"))))
        .returning({ id: projects.id })
    : [];
  return row ? c.body(null, 204) : c.json({ message: "Project not found" }, 404);
});
