import assert from "node:assert/strict";
import { test } from "node:test";
import { allowSubmissionShared } from "./rateLimit.ts";
import { createRedis, redisSettings, type Command, type Redis } from "./redis.ts";
import { KEYS, SAVE_REQUEST_SCRIPT, saveFeedback, saveRequest } from "./store.ts";
import { feedbackMessage, requestMessage, sendTelegram, telegramSettings } from "./telegram.ts";

const REQUEST = {
  requested_name: "সারা",
  notes: "",
  name: "Test Person",
  phone: "01712345678",
  email: "person@example.com",
  transaction_id: "8N7A5D2K1L",
};

/** An in-memory Redis that knows the few commands the site sends. */
function fakeRedis() {
  const strings = new Map<string, string>();
  const lists = new Map<string, string[]>();
  const sent: Command[] = [];
  const redis: Redis = async (command) => {
    sent.push(command);
    const [name, ...args] = command.map(String);
    if (name === "EVAL") {
      assert.equal(args[0], SAVE_REQUEST_SCRIPT);
      const [, , transactionKey, listKey, reference, record] = args;
      if (strings.has(transactionKey)) return 0;
      strings.set(transactionKey, reference);
      lists.set(listKey, [...(lists.get(listKey) ?? []), record]);
      return 1;
    }
    if (name === "RPUSH") {
      lists.set(args[0], [...(lists.get(args[0]) ?? []), args[1]]);
      return lists.get(args[0])!.length;
    }
    if (name === "INCR") {
      const next = Number(strings.get(args[0]) ?? 0) + 1;
      strings.set(args[0], String(next));
      return next;
    }
    if (name === "EXPIRE") return 1;
    throw new Error(`fake Redis doesn't know ${name}`);
  };
  return { redis, strings, lists, sent };
}

test("Redis settings come from Vercel's or Upstash's names, and need both parts", () => {
  assert.deepEqual(redisSettings({ KV_REST_API_URL: "https://a.upstash.io/", KV_REST_API_TOKEN: "t" }), {
    url: "https://a.upstash.io",
    token: "t",
  });
  assert.deepEqual(redisSettings({ UPSTASH_REDIS_REST_URL: "https://b.upstash.io", UPSTASH_REDIS_REST_TOKEN: "u" }), {
    url: "https://b.upstash.io",
    token: "u",
  });
  assert.equal(redisSettings({ KV_REST_API_URL: "https://a.upstash.io" }), null);
  assert.equal(redisSettings({}), null);
});

test("a Redis command goes to Upstash as a JSON array, and its error never holds the values", async () => {
  let seen: { url: string; init: RequestInit } | undefined;
  const ok = createRedis({ url: "https://a.upstash.io", token: "secret" }, (async (url: string, init: RequestInit) => {
    seen = { url, init };
    return new Response(JSON.stringify({ result: 3 }));
  }) as typeof fetch);
  assert.equal(await ok(["RPUSH", "list", "01712345678"]), 3);
  assert.equal(seen?.url, "https://a.upstash.io");
  assert.equal(seen?.init.body, '["RPUSH","list","01712345678"]');
  assert.equal((seen?.init.headers as Record<string, string>).Authorization, "Bearer secret");

  const failing = createRedis({ url: "https://a.upstash.io", token: "t" }, (async () =>
    new Response(JSON.stringify({ error: "WRONGPASS" }), { status: 401 })) as unknown as typeof fetch);
  await assert.rejects(failing(["RPUSH", "list", "01712345678"]), (error: Error) => {
    assert.match(error.message, /^RPUSH: HTTP 401, WRONGPASS$/);
    return !error.message.includes("01712345678");
  });
});

test("with Redis, a request is saved once, and its transaction ID can't pay twice", async () => {
  const { redis, lists, strings } = fakeRedis();
  const reference = await saveRequest(REQUEST, "unused", redis);
  assert.match(reference ?? "", /^[0-9A-F]{8}$/);
  assert.equal(strings.get(KEYS.transaction(REQUEST.transaction_id)), reference);
  const [saved] = lists.get(KEYS.requests)!.map((line) => JSON.parse(line));
  assert.equal(saved.id, reference);
  assert.equal(saved.phone, REQUEST.phone);

  assert.equal(await saveRequest({ ...REQUEST, name: "Someone Else" }, "unused", redis), null);
  const both = await Promise.all([
    saveRequest({ ...REQUEST, transaction_id: "AAAAAAAAAA" }, "unused", redis),
    saveRequest({ ...REQUEST, transaction_id: "AAAAAAAAAA" }, "unused", redis),
  ]);
  assert.equal(both.filter(Boolean).length, 1);
  assert.equal(lists.get(KEYS.requests)!.length, 2);
});

test("with Redis, feedback goes to its own list", async () => {
  const { redis, lists } = fakeRedis();
  const reference = await saveFeedback({ kind: "general", pillar: "", entry: "sara", page: "", message: "A source", name: "", email: "" }, "unused", redis);
  const [saved] = lists.get(KEYS.feedback)!.map((line) => JSON.parse(line));
  assert.equal(saved.id, reference);
  assert.equal(saved.message, "A source");
});

test("the shared limit counts in Redis without storing the address, and falls back if Redis fails", async () => {
  const { redis, strings } = fakeRedis();
  const now = Date.UTC(2026, 10, 8, 10, 15);
  const results = [];
  for (let attempt = 0; attempt < 11; attempt += 1) results.push(await allowSubmissionShared("203.0.113.9", redis, now));
  assert.deepEqual(results, [...Array(10).fill(true), false]);
  assert.ok([...strings.keys()].every((key) => !key.includes("203.0.113.9")));
  // The next clock hour starts a new count.
  assert.equal(await allowSubmissionShared("203.0.113.9", redis, now + 60 * 60 * 1000), true);

  const broken: Redis = async () => {
    throw new Error("down");
  };
  assert.equal(await allowSubmissionShared("198.51.100.1", broken, now), true);
});

test("Telegram settings need both the token and the chat", () => {
  assert.deepEqual(telegramSettings({ TELEGRAM_BOT_TOKEN: "1:abc", TELEGRAM_CHAT_ID: "-100" }), { token: "1:abc", chatId: "-100" });
  assert.equal(telegramSettings({ TELEGRAM_BOT_TOKEN: "1:abc" }), null);
});

test("alerts list what to check, with the text made safe for Telegram", () => {
  const request = requestMessage("AB12CD34", { ...REQUEST, notes: "<b>bold</b> & more" });
  assert.match(request, /AB12CD34/);
  assert.match(request, /<code>8N7A5D2K1L<\/code>/);
  assert.match(request, /<code>01712345678<\/code>/);
  assert.match(request, /&lt;b&gt;bold&lt;\/b&gt; &amp; more/);

  const feedback = feedbackMessage("EF56", { kind: "question", pillar: "kosha", entry: "sara", page: "/entry/sara", message: "x".repeat(5000), name: "", email: "a@b.co" });
  assert.match(feedback, /^<b>Question<\/b>/);
  // With SITE_URL set, the entry is a link to its page.
  assert.match(feedback, /Entry: (<a href="[^"]*\/entry\/sara">)?sara/);
  assert.match(feedback, /About: প্রত্নকোষ/);
  assert.match(feedback, /Page: (<a href="[^"]*\/entry\/sara">)?\/entry\/sara/);
  assert.match(feedback, /From: a@b\.co/);
  assert.ok(feedback.length < 4096);
});

test("an alert goes to the chat, and a failure is reported, not thrown", async () => {
  assert.equal(await sendTelegram("hi", null), false);
  let body: Record<string, unknown> = {};
  const sent = await sendTelegram("hi", { token: "1:abc", chatId: "-100" }, (async (url: string, init: RequestInit) => {
    assert.equal(url, "https://api.telegram.org/bot1:abc/sendMessage");
    body = JSON.parse(String(init.body));
    return new Response("{}");
  }) as typeof fetch);
  assert.equal(sent, true);
  assert.equal(body.chat_id, "-100");
  assert.equal(body.parse_mode, "HTML");

  const quiet = console.error;
  console.error = () => {};
  try {
    assert.equal(
      await sendTelegram("hi", { token: "1:abc", chatId: "-100" }, (async () => {
        throw new Error("offline");
      }) as typeof fetch),
      false
    );
  } finally {
    console.error = quiet;
  }
});
