import assert from "node:assert/strict";
import { test } from "node:test";
import { commitFiles, GitHubError, githubSettings, readFiles, readFolder } from "./github.ts";

const SETTINGS = { token: "ghp_test", owner: "syzarn", name: "pratna.directory", branch: "main" };

/** A fake GitHub GraphQL endpoint: records each request and answers with `reply`. */
function fakeGitHub(reply: (body: { query: string; variables: Record<string, unknown> }) => unknown, status = 200) {
  const seen: Array<{ query: string; variables: Record<string, unknown>; headers: Record<string, string> }> = [];
  const fetcher = (async (url: string, init: RequestInit) => {
    assert.equal(url, "https://api.github.com/graphql");
    const body = JSON.parse(String(init.body));
    seen.push({ ...body, headers: init.headers as Record<string, string> });
    return new Response(JSON.stringify(reply(body)), { status });
  }) as typeof fetch;
  return { fetcher, seen };
}

test("GitHub saving is on only on Vercel, or when asked for, with a token and an owner/name repository", () => {
  const base = { GITHUB_TOKEN: "t", GITHUB_REPO: "syzarn/pratna.directory" };
  assert.equal(githubSettings(base), null);
  assert.deepEqual(githubSettings({ ...base, VERCEL: "1" }), { token: "t", owner: "syzarn", name: "pratna.directory", branch: "main" });
  assert.equal(githubSettings({ ...base, ADMIN_SAVES_TO_GITHUB: "1", GITHUB_BRANCH: "edits" })?.branch, "edits");
  assert.equal(githubSettings({ GITHUB_TOKEN: "t", GITHUB_REPO: "https://github.com/a/b.git", VERCEL: "1" })?.name, "b");
  assert.equal(githubSettings({ GITHUB_TOKEN: "t", GITHUB_REPO: "just-a-name", VERCEL: "1" }), null);
  assert.equal(githubSettings({ GITHUB_REPO: "a/b", VERCEL: "1" }), null);
});

test("files are read from the branch's latest commit, in one request", async () => {
  const { fetcher, seen } = fakeGitHub(() => ({
    data: { repository: { ref: { target: { oid: "abc123", f0: { object: { text: "{}\n", isTruncated: false } }, f1: null } } } },
  }));
  const result = await readFiles(SETTINGS, ["data/registers/sara.json", "data/satellites/translations/sara.trans.json"], fetcher);
  assert.deepEqual(result, { head: "abc123", texts: ["{}\n", null] });
  assert.equal(seen.length, 1);
  assert.equal(seen[0].variables.p0, "data/registers/sara.json");
  assert.equal(seen[0].variables.ref, "refs/heads/main");
  assert.equal(seen[0].headers.Authorization, "Bearer ghp_test");
});

test("a folder is read with every file's text", async () => {
  const { fetcher } = fakeGitHub(() => ({
    data: {
      repository: {
        ref: {
          target: {
            oid: "def456",
            file: {
              object: {
                entries: [
                  { name: "sara.json", type: "blob", object: { text: '{"slug":"sara"}', isTruncated: false } },
                  { name: "nested", type: "tree", object: {} },
                ],
              },
            },
          },
        },
      },
    },
  }));
  assert.deepEqual(await readFolder(SETTINGS, "data/registers", fetcher), {
    head: "def456",
    files: [{ name: "sara.json", text: '{"slug":"sara"}' }],
  });
});

test("a file too large for the API is refused, not read cut short", async () => {
  const { fetcher } = fakeGitHub(() => ({
    data: { repository: { ref: { target: { oid: "a", f0: { object: { text: "{", isTruncated: true } } } } } },
  }));
  await assert.rejects(readFiles(SETTINGS, ["data/big.json"], fetcher), /too large/);
});

test("a save is one commit on top of the commit it read, with the files in base64", async () => {
  const { fetcher, seen } = fakeGitHub(() => ({ data: { createCommitOnBranch: { commit: { oid: "new789" } } } }));
  const oid = await commitFiles(SETTINGS, "abc123", [{ path: "data/registers/sara.json", text: "সারা\n" }], "Edit Sara", fetcher);
  assert.equal(oid, "new789");
  const input = seen[0].variables.input as {
    expectedHeadOid: string;
    branch: { repositoryNameWithOwner: string; branchName: string };
    fileChanges: { additions: Array<{ path: string; contents: string }> };
  };
  assert.equal(input.expectedHeadOid, "abc123");
  assert.deepEqual(input.branch, { repositoryNameWithOwner: "syzarn/pratna.directory", branchName: "main" });
  assert.equal(Buffer.from(input.fileChanges.additions[0].contents, "base64").toString("utf8"), "সারা\n");
});

test("GitHub's refusals are told apart: the branch moved, or the token can't write", async () => {
  const moved = fakeGitHub(() => ({ errors: [{ message: "Expected branch to point to \"abc\" but it did not." }] }));
  await assert.rejects(commitFiles(SETTINGS, "abc", [], "x", moved.fetcher), (error: GitHubError) => error.kind === "moved");

  const forbidden = fakeGitHub(() => ({ errors: [{ type: "FORBIDDEN", message: "Resource not accessible by personal access token" }] }));
  await assert.rejects(commitFiles(SETTINGS, "abc", [], "x", forbidden.fetcher), (error: GitHubError) => error.kind === "auth");

  const badToken = fakeGitHub(() => ({ message: "Bad credentials" }), 401);
  await assert.rejects(readFiles(SETTINGS, ["a"], badToken.fetcher), (error: GitHubError) => error.kind === "auth");

  const noBranch = fakeGitHub(() => ({ data: { repository: { ref: null } } }));
  await assert.rejects(readFiles(SETTINGS, ["a"], noBranch.fetcher), /branch main wasn't found/);
});
