import { test } from "node:test";
import assert from "node:assert/strict";
import { askClaude, checkClaudeKey } from "../packages/shared/src/claude.ts";
import { parseAnswer } from "../packages/shared/src/answer.ts";
import { C, nightColour } from "../packages/shared/src/index.ts";
import { drawable } from "../packages/math-engine/src/index.ts";
import { mathPresets } from "../packages/math-engine/src/catalog.ts";
import { physicsPresets } from "../packages/physics-engine/src/catalog.ts";

const events = (...list: object[]) => list.map((e: any) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join("");
const text = (t: string) => ({ type: "content_block_delta", index: 1, delta: { type: "text_delta", text: t } });
/** A pretend server that sends its reply in pieces of `size` bytes, so characters and lines get split. */
const server = (body: string, status = 200, size = 7) => {
  const calls: { url: string; init: any }[] = [];
  const get = (async (url: string, init: any) => {
    calls.push({ url, init });
    const bytes = new TextEncoder().encode(body);
    return new Response(new ReadableStream({ start(c) { for (let i = 0; i < bytes.length; i += size) c.enqueue(bytes.slice(i, i + size)); c.close(); } }), { status });
  }) as unknown as typeof fetch;
  return { calls, get };
};
const ask = async (get: typeof fetch) => {
  let out = "";
  for await (const piece of askClaude({ key: "k", model: "m", system: "s", messages: [{ role: "user", content: "hi" }], get })) out += piece;
  return out;
};

test("a streamed answer arrives whole, without the thinking", async () => {
  const { get, calls } = server(events(
    { type: "message_start", message: {} }, { type: "content_block_delta", index: 0, delta: { type: "thinking_delta", thinking: "secret" } }, { type: "ping" },
    text("x = √3"), text("/3 ✓"), { type: "message_delta", delta: { stop_reason: "end_turn" } }, { type: "message_stop" }));
  assert.equal(await ask(get), "x = √3/3 ✓");
  assert.equal(calls[0].url, "https://api.anthropic.com/v1/messages");
  assert.equal(calls[0].init.headers["x-api-key"], "k");
});

test("problems are explained", async () => {
  const fail = (status: number, type: string, message = "m") => ask(server(JSON.stringify({ error: { type, message } }), status).get);
  await assert.rejects(fail(401, "authentication_error"), /didn’t accept that key/);
  await assert.rejects(fail(400, "invalid_request_error", "Your credit balance is too low"), /out of credit/);
  await assert.rejects(fail(429, "rate_limit_error"), /usage limit/);
  await assert.rejects(ask(server(events(text("a"), { type: "error", error: { type: "overloaded_error" } })).get), /very busy/);
  await assert.rejects(ask(server(events(text("a"))).get), /dropped/);
  await assert.rejects(checkClaudeKey("k", (async () => { throw new TypeError("Failed to fetch"); }) as typeof fetch), /school network/);
  assert.match(await ask(server(events(text("a"), { type: "message_delta", delta: { stop_reason: "max_tokens" } }, { type: "message_stop" })).get), /length limit/);
});

test("graphs inside an answer", () => {
  assert.deepEqual(parseAnswer("Look:\n[[graph: y = x^2 - 4]]\nDone").map((b) => b.kind), ["paragraph", "graph", "paragraph"]);
  for (const part of ["Look:\n[", "Look:\n[[gra", "Look:\n[[graph: y = x]"]) assert.deepEqual(parseAnswer(part, true), [{ kind: "paragraph", lines: [[{ kind: "text", text: "Look:" }]] }], part);
  for (const good of ["y = x^2 - 4", "x^2 + y^2 = 25", "y >= 2*x", "y = 2*sin(pi*x)"]) assert.ok(drawable(good), good);
  for (const bad of ["y = a*x", "y = ", "import({})", "y = x; 2", "y = createUnit(1)", "hello there"]) assert.ok(!drawable(bad), bad);
});

test("every figure stays visible in dark mode", () => {
  const luminance = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
  const contrast = (hex: string) => (luminance(hex) + 0.05) / (luminance("#151518") + 0.05);
  for (const p of [...mathPresets, ...physicsPresets]) {
    const params = Object.fromEntries(p.params.map((q) => [q.key, q.value]));
    const view = typeof p.view === "function" ? p.view(params) : p.view;
    const scene = p.build(params, (p.duration?.(params) ?? 0) / 2, view);
    for (const s of [...scene.shapes, ...(scene.charts ?? []).flatMap((c) => c.shapes)]) {
      const colour = s.c;
      if (!colour || !/^#[0-9a-f]{6}$/i.test(colour) || colour === "#ffffff") continue;
      assert.ok(contrast(nightColour(colour)) > 2, `${p.id}: ${colour}`);
    }
  }
  assert.equal(nightColour(`${C.blue}44`), "#6aa1ff44");
  assert.equal(nightColour("transparent"), "transparent");
});
