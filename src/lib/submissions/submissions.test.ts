import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { allowSubmission } from "./rateLimit.ts";
import { saveFeedback, saveRequest } from "./store.ts";
import { normalizePhone, normalizeTransactionId, validateFeedback, validateRequest } from "./validate.ts";

const REQUEST = {
  requested_name: "সারা",
  notes: "",
  name: "Test Person",
  phone: "01712345678",
  email: "person@example.com",
  transaction_id: "8N7A5D2K1L",
};

test("phone numbers normalize, including Bengali digits and the country code", () => {
  assert.equal(normalizePhone("01712345678"), "01712345678");
  assert.equal(normalizePhone("০১৭১২৩৪৫৬৭৮"), "01712345678");
  assert.equal(normalizePhone("+880 1712-345678"), "01712345678");
  assert.equal(normalizePhone("+44 7911 123456"), "+447911123456");
});

test("phone numbers that can't be reached are refused", () => {
  assert.equal(normalizePhone("01212345678"), null);
  assert.equal(normalizePhone("0171234"), null);
  assert.equal(normalizePhone("+8801712"), null);
  assert.equal(normalizePhone("call me"), null);
});

test("transaction IDs normalize and malformed ones are refused", () => {
  assert.equal(normalizeTransactionId(" 8n7a5d2k1l "), "8N7A5D2K1L");
  assert.equal(normalizeTransactionId("৮N7A5D2K1L"), "8N7A5D2K1L");
  assert.equal(normalizeTransactionId("ABC"), null);
  assert.equal(normalizeTransactionId("8N7A-5D2K-1L"), null);
});

test("a request needs every field except notes", () => {
  const result = validateRequest({});
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.deepEqual(result.errors, {
    requested_name: "required",
    name: "required",
    phone: "required",
    email: "required",
    transaction_id: "required",
  });
});

test("a request reports each malformed field and overlong text", () => {
  const result = validateRequest({
    requested_name: "x".repeat(121),
    name: "A",
    phone: "12",
    email: "nope",
    transaction_id: "!",
  });
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.deepEqual(result.errors, {
    requested_name: "too_long",
    phone: "phone",
    email: "email",
    transaction_id: "transaction",
  });
});

test("a valid request comes back normalized", () => {
  const result = validateRequest({ ...REQUEST, phone: "+8801712345678", transaction_id: "8n7a5d2k1l" });
  assert.deepEqual(result, { ok: true, data: REQUEST });
});

test("feedback needs only a message, and email is checked only if given", () => {
  assert.equal(validateFeedback({ message: "A source" }, []).ok, true);
  const empty = validateFeedback({ message: "  " }, []);
  assert.deepEqual(empty, { ok: false, errors: { message: "required" } });
  const badEmail = validateFeedback({ message: "A source", email: "nope" }, []);
  assert.deepEqual(badEmail, { ok: false, errors: { email: "email" } });
});

test("feedback is general unless marked as a question", () => {
  const kindOf = (kind?: string) => {
    const result = validateFeedback({ message: "m", ...(kind ? { kind } : {}) }, []);
    return result.ok && result.data.kind;
  };
  assert.equal(kindOf(), "general");
  assert.equal(kindOf("question"), "question");
  assert.equal(kindOf("other"), "general");
});

test("feedback names a pillar only if it's one of the four", () => {
  const pillarOf = (pillar: string) => {
    const result = validateFeedback({ message: "m", pillar }, []);
    return result.ok && result.data.pillar;
  };
  assert.equal(pillarOf("shastra"), "shastra");
  assert.equal(pillarOf(""), "");
  assert.equal(pillarOf("admin"), "");
});

test("feedback keeps a page on this site and drops anything else", () => {
  const pageOf = (page: string) => {
    const result = validateFeedback({ message: "m", page }, []);
    return result.ok && result.data.page;
  };
  assert.equal(pageOf("/shastra/rigveda/1/1#p3"), "/shastra/rigveda/1/1#p3");
  assert.equal(pageOf("https://example.com/"), "");
  assert.equal(pageOf("//example.com/"), "");
  assert.equal(pageOf('/a"><script>'), "");
  assert.equal(pageOf(`/${"a".repeat(400)}`), "");
});

test("feedback keeps a known entry and drops an unknown one", () => {
  const known = validateFeedback({ message: "m", entry: "sara" }, ["sara"]);
  assert.equal(known.ok && known.data.entry, "sara");
  const unknown = validateFeedback({ message: "m", entry: "../etc" }, ["sara"]);
  assert.equal(unknown.ok && unknown.data.entry, "");
});

test("requests are saved one per line, and a used transaction ID is refused", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "pratna-submissions-"));
  try {
    const reference = await saveRequest(REQUEST, dir);
    assert.match(reference ?? "", /^[0-9A-F]{8}$/);
    assert.equal(await saveRequest({ ...REQUEST, name: "Someone else" }, dir), null);
    assert.ok(await saveRequest({ ...REQUEST, transaction_id: "AAAAAAAAAA" }, dir));

    const lines = (await readFile(path.join(dir, "requests.jsonl"), "utf8")).trim().split("\n");
    assert.equal(lines.length, 2);
    assert.equal(JSON.parse(lines[0]).id, reference);
    assert.equal(JSON.parse(lines[0]).phone, REQUEST.phone);
  } finally {
    await rm(dir, { recursive: true });
  }
});

test("two requests sent at once with one transaction ID save only one", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "pratna-submissions-"));
  try {
    const results = await Promise.all([saveRequest(REQUEST, dir), saveRequest(REQUEST, dir)]);
    assert.equal(results.filter(Boolean).length, 1);
  } finally {
    await rm(dir, { recursive: true });
  }
});

test("feedback is saved to its own file", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "pratna-submissions-"));
  try {
    await saveFeedback({ kind: "general", pillar: "kosha", entry: "sara", page: "", message: "A source", name: "", email: "" }, dir);
    const record = JSON.parse(await readFile(path.join(dir, "feedback.jsonl"), "utf8"));
    assert.equal(record.entry, "sara");
    assert.equal(record.message, "A source");
  } finally {
    await rm(dir, { recursive: true });
  }
});

test("an address is limited within the hour and allowed again after it", () => {
  const start = 1_000_000;
  for (let count = 0; count < 10; count += 1) assert.equal(allowSubmission("a", start), true);
  assert.equal(allowSubmission("a", start), false);
  assert.equal(allowSubmission("b", start), true);
  assert.equal(allowSubmission("a", start + 60 * 60 * 1000), true);
});
