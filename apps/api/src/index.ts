import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import type { HealthDto } from "@app/dto";

const app = new Hono();
app.use("*", cors());

app.get("/health", (c) => {
  const body: HealthDto = { status: "ok", time: new Date().toISOString() };
  return c.json(body);
});

const port = Number(process.env.API_PORT ?? 3000);
serve({ fetch: app.fetch, port }, () => console.log(`api on :${port}`));
