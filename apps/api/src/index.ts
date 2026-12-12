import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import type { HealthDto } from "@app/dto";
import { auth, AUTH_BASE_PATH, WEB_URL } from "./auth";
import { projectRoutes } from "./projects";

const app = new Hono();
app.use("*", cors({ origin: WEB_URL, credentials: true, allowMethods: ["GET", "POST", "DELETE"] }));
app.on(["GET", "POST"], `${AUTH_BASE_PATH}/*`, (c) => auth.handler(c.req.raw));

app.route("/api/projects", projectRoutes);

app.get("/health", (c) => {
  const body: HealthDto = { status: "ok", time: new Date().toISOString() };
  return c.json(body);
});

const port = Number(process.env.API_PORT ?? 3000);
serve({ fetch: app.fetch, port }, () => console.log(`api on :${port}`));
