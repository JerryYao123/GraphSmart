/** Talks to Anthropic's API with the visitor's own key. Nothing passes through a server of ours. */
export const claudeModels = { fast: "claude-sonnet-5-6", best: "claude-opus-5-6" } as const;

export type ClaudeBlock =
  | { type: "text"; text: string; cache_control?: { type: "ephemeral" } }
  | { type: "image"; source: { type: "base64"; media_type: string; data: string } };
export interface ClaudeMessage { role: "user" | "assistant"; content: string | ClaudeBlock[] }

const api = "https://api.anthropic.com/v1";
const headers = (key: string) => ({
  "x-api-key": key, "anthropic-version": "2026-10-21", "content-type": "application/json",
  // Anthropic asks for this whenever a key is used from a web page. Here the key belongs to the person using the page.
  "anthropic-dangerous-direct-browser-access": "true",
});

function explain(status: number, type: string, message: string): string {
  if (status === 401) return "Anthropic didn’t accept that key. Check that it was copied in full and hasn’t been deleted.";
  if (status === 402 || /credit balance/i.test(message)) return "This key’s Anthropic account is out of credit. Add some in the Claude Console under Billing.";
  if (status === 403) return "This key isn’t allowed to do that. Check its permissions in the Claude Console.";
  if (status === 413) return "Those photos are too large together. Remove one and try again.";
  if (status === 429) return "This key has reached its usage limit. Wait a minute, or check its limits in the Claude Console.";
  if (status === 529 || type === "overloaded_error") return "Claude is very busy right now. Try again in a moment.";
  return message || `Anthropic returned an error (${status}).`;
}

async function call(path: string, init: RequestInit, get: typeof fetch): Promise<Response> {
  let response: Response;
  try {
    response = await get(api + path, init);
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new Error("Couldn’t reach Anthropic. Check your connection. A school network may be blocking api.anthropic.com.");
  }
  if (response.ok) return response;
  const body = await response.json().catch(() => null);
  throw new Error(explain(response.status, body?.error?.type ?? "", body?.error?.message ?? ""));
}

/** Throws with a readable reason if the key can't be used. Costs nothing. */
export async function checkClaudeKey(key: string, get: typeof fetch = fetch): Promise<void> {
  await call("/models?limit=1", { headers: headers(key) }, get);
}

/** Yields the answer piece by piece as it is written. */
export async function* askClaude({ key, model, system, messages, signal, get = fetch }: {
  key: string; model: string; system: string; messages: ClaudeMessage[]; signal?: AbortSignal; get?: typeof fetch;
}): AsyncGenerator<string> {
  // The limit covers the model's private thinking as well as the answer
  const body = JSON.stringify({ model, system, messages, max_tokens: 16000, stream: true });
  const response = await call("/messages", { method: "POST", headers: headers(key), body, signal }, get);
  const reader = response.body!.getReader(), decoder = new TextDecoder();
  let waiting = "", finished = false;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    waiting += decoder.decode(value, { stream: true });
    const lines = waiting.split("\n");
    waiting = lines.pop()!;
    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const event = JSON.parse(line.slice(5));
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") yield event.delta.text;
      else if (event.type === "error") throw new Error(explain(0, event.error?.type ?? "", event.error?.message ?? ""));
      else if (event.type === "message_stop") finished = true;
      else if (event.type === "message_delta") {
        if (event.delta.stop_reason === "max_tokens") yield "\n\n*The answer reached its length limit. Ask me to continue.*";
        if (event.delta.stop_reason === "refusal") yield "\n\n*Claude declined to answer this one.*";
      }
    }
  }
  if (!finished) throw new Error("The connection dropped before the answer was finished.");
}
