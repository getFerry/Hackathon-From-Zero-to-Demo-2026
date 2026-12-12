// The one place that talks to DeepSeek: a JSON request, parsed by the caller, tried twice.

const ATTEMPTS = 2;

export const deepSeekEnabled = () => Boolean(process.env.DEEPSEEK_API_KEY);

async function requestContent(system: string, user: unknown): Promise<string> {
  const response = await fetch("https://api.deepseek.com/chat/completions", {
    method: "POST",
    signal: AbortSignal.timeout(60_000),
    headers: {
      Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.DEEPSEEK_MODEL || "deepseek-flash",
      temperature: 0,
      max_tokens: 4000,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: JSON.stringify(user) },
      ],
    }),
  });
  if (!response.ok) throw new Error(`DeepSeek API gaf HTTP ${response.status}: ${(await response.text()).slice(0, 500)}`);
  const body = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  const content = body.choices?.[0]?.message?.content;
  if (!content) throw new Error("DeepSeek API gaf geen tekst terug.");
  return content;
}

/** Asks for a JSON answer and lets `parse` check it. The model occasionally returns malformed JSON, so one retry. */
export async function requestJson<T>(system: string, user: unknown, parse: (content: string) => T): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return parse(await requestContent(system, user));
    } catch (error) {
      if (attempt >= ATTEMPTS) throw error;
    }
  }
}
