import assert from "node:assert/strict";
import { test } from "node:test";
import type { Command, Redis } from "../submissions/redis.ts";
import { CLEAR_PUSHED_SCRIPT, fingerprint, PENDING_KEY, stagedFiles } from "./files.ts";

const SETTINGS = { token: "t", owner: "syzarn", name: "pratna.directory", branch: "main" };

/** A Redis hash in memory, with the commands the admin page sends. */
function fakeRedis() {
  const hash = new Map<string, string>();
  const redis: Redis = async (command: Command) => {
    const words = command.map(String);
    if (words[0] === "EVAL") {
      // EVAL script 1 key field value field value ...
      const [, script, , key, ...rest] = words;
      assert.equal(script, CLEAR_PUSHED_SCRIPT);
      assert.equal(key, PENDING_KEY);
      let cleared = 0;
      for (let index = 0; index < rest.length; index += 2) {
        if (hash.get(rest[index]) === rest[index + 1]) {
          hash.delete(rest[index]);
          cleared += 1;
        }
      }
      return cleared;
    }
    const [name, key, ...args] = words;
    assert.equal(key, PENDING_KEY);
    if (name === "HGETALL") return [...hash].flat();
    if (name === "HMGET") return args.map((field) => hash.get(field) ?? null);
    if (name === "HSET") {
      for (let index = 0; index < args.length; index += 2) hash.set(args[index], args[index + 1]);
      return args.length / 2;
    }
    if (name === "HDEL") return args.filter((field) => hash.delete(field)).length;
    throw new Error(`fake Redis doesn't know ${name}`);
  };
  return { redis, hash };
}

/** A GitHub repository in memory, answering the GraphQL queries github.ts sends. */
function fakeGitHub(files: Record<string, string>) {
  const repo = { head: "c0", files: new Map(Object.entries(files)), commits: [] as Array<{ headline: string; body?: string; paths: string[] }> };
  const fetcher = (async (_url: string, init: RequestInit) => {
    const { query, variables } = JSON.parse(String(init.body));
    const reply = (data: unknown) => new Response(JSON.stringify({ data }));
    if (query.includes("createCommitOnBranch")) {
      const { input } = variables;
      if (input.expectedHeadOid !== repo.head) return new Response(JSON.stringify({ errors: [{ message: "Expected branch to point to x" }] }));
      for (const addition of input.fileChanges.additions) repo.files.set(addition.path, Buffer.from(addition.contents, "base64").toString("utf8"));
      repo.head = `c${repo.commits.length + 1}`;
      repo.commits.push({ ...input.message, paths: input.fileChanges.additions.map((addition: { path: string }) => addition.path) });
      return reply({ createCommitOnBranch: { commit: { oid: repo.head } } });
    }
    if (query.includes("entries")) {
      const prefix = `${variables.path}/`;
      const entries = [...repo.files]
        .filter(([path]) => path.startsWith(prefix) && !path.slice(prefix.length).includes("/"))
        .map(([path, text]) => ({ name: path.slice(prefix.length), type: "blob", object: { text, isTruncated: false } }));
      return reply({ repository: { ref: { target: { oid: repo.head, file: { object: { entries } } } } } });
    }
    const target: Record<string, unknown> = { oid: repo.head };
    for (const [name, value] of Object.entries(variables)) {
      if (!/^p\d+$/.test(name)) continue;
      const text = repo.files.get(value as string);
      target[`f${name.slice(1)}`] = text === undefined ? null : { object: { text, isTruncated: false } };
    }
    return reply({ repository: { ref: { target } } });
  }) as typeof fetch;
  return { repo, fetcher };
}

test("a save waits in Redis, and reads show it on top of GitHub", async () => {
  const { repo, fetcher } = fakeGitHub({ "data/registers/sara.json": "old sara", "data/registers/hiya.json": "hiya" });
  const { redis } = fakeRedis();
  const files = stagedFiles(SETTINGS, redis, fetcher);

  await files.write([{ path: "data/registers/sara.json", text: "new sara" }], "Edit Sara");
  await files.write([{ path: "data/registers/tansu.json", text: "tansu" }], "Add Tansu");
  assert.equal(repo.commits.length, 0, "nothing goes to GitHub on save");

  assert.deepEqual(await files.read(["data/registers/sara.json", "data/registers/hiya.json"]), ["new sara", "hiya"]);
  const folder = await files.readFolder("data/registers");
  assert.deepEqual(folder.map((file) => file.name).sort(), ["hiya.json", "sara.json", "tansu.json"]);
  assert.deepEqual((await files.pending()).map((change) => [change.path, change.label]), [
    ["data/registers/sara.json", "Edit Sara"],
    ["data/registers/tansu.json", "Add Tansu"],
  ]);
});

test("push sends every waiting save in one commit, then clears them", async () => {
  const { repo, fetcher } = fakeGitHub({ "data/registers/sara.json": "old sara" });
  const { redis, hash } = fakeRedis();
  const files = stagedFiles(SETTINGS, redis, fetcher);
  await files.write([{ path: "data/registers/sara.json", text: "sara 1" }], "Edit Sara");
  await files.write([{ path: "data/registers/sara.json", text: "sara 2" }], "Edit Sara");
  await files.write([{ path: "data/languages.json", text: "{}" }, { path: "data/terms.json", text: "{}" }], "Edit languages and terms");

  const result = await files.push();
  assert.equal(result.ok, true);
  assert.equal(repo.commits.length, 1);
  assert.equal(repo.commits[0].headline, "2 changes from the admin page");
  assert.equal(repo.commits[0].body, "- Edit Sara\n- Edit languages and terms");
  assert.equal(repo.files.get("data/registers/sara.json"), "sara 2");
  assert.equal(hash.size, 0);
  assert.deepEqual(await files.push(), { ok: true, commit: null, pushed: [] });
});

test("push refuses, and keeps everything, if a saved file changed on GitHub meanwhile", async () => {
  const { repo, fetcher } = fakeGitHub({ "data/registers/sara.json": "old sara", "data/registers/hiya.json": "hiya" });
  const { redis, hash } = fakeRedis();
  const files = stagedFiles(SETTINGS, redis, fetcher);
  await files.write([{ path: "data/registers/sara.json", text: "my sara" }], "Edit Sara");
  await files.write([{ path: "data/registers/hiya.json", text: "my hiya" }], "Edit Hiya");
  // Pushed from your computer after the save here.
  repo.files.set("data/registers/sara.json", "sara from git");
  repo.head = "c-other";

  assert.deepEqual(await files.push(), { ok: false, reason: "conflict", paths: ["data/registers/sara.json"] });
  assert.equal(repo.commits.length, 0);
  assert.equal(hash.size, 2);

  await files.discard("data/registers/sara.json");
  const result = await files.push();
  assert.ok(result.ok && result.commit);
  assert.equal(repo.commits[0].headline, "Edit Hiya (admin page)");
  assert.equal(repo.files.get("data/registers/sara.json"), "sara from git");
});

test("a commit to other files meanwhile doesn't block a push", async () => {
  const { repo, fetcher } = fakeGitHub({ "data/registers/sara.json": "old sara", "README.md": "readme" });
  const { redis } = fakeRedis();
  const files = stagedFiles(SETTINGS, redis, fetcher);
  await files.write([{ path: "data/registers/sara.json", text: "my sara" }], "Edit Sara");
  repo.files.set("README.md", "new readme");
  repo.head = "c-other";
  const result = await files.push();
  assert.ok(result.ok);
  assert.equal(repo.files.get("data/registers/sara.json"), "my sara");
  assert.equal(repo.files.get("README.md"), "new readme");
});

test("a save keeps what its file was on GitHub before the first save, through later saves", async () => {
  const { fetcher } = fakeGitHub({ "data/registers/sara.json": "old sara" });
  const { redis, hash } = fakeRedis();
  const files = stagedFiles(SETTINGS, redis, fetcher);
  await files.write([{ path: "data/registers/sara.json", text: "a" }], "Edit Sara");
  await files.write([{ path: "data/registers/sara.json", text: "b" }], "Edit Sara");
  await files.write([{ path: "data/registers/new.json", text: "n" }], "Add New");
  assert.equal(JSON.parse(hash.get("data/registers/sara.json")!).original, fingerprint("old sara"));
  assert.equal(JSON.parse(hash.get("data/registers/new.json")!).original, "");
});
