/**
 * Reading and committing the data files through GitHub's GraphQL API, for the live site. Vercel
 * can't change its own files, so saves wait in Redis and Push commits them here, and Vercel
 * redeploys from the commit. See ./files.ts.
 */

type Env = Record<string, string | undefined>;

export interface GitHubSettings {
  token: string;
  owner: string;
  name: string;
  branch: string;
}

/**
 * The repository settings, used only on Vercel, or locally with ADMIN_SAVES_TO_GITHUB=1. Locally
 * the admin page normally saves to the files, which you commit yourself.
 */
export function githubSettings(env: Env = process.env): GitHubSettings | null {
  const token = env.GITHUB_TOKEN?.trim();
  const [owner, name, ...rest] = (env.GITHUB_REPO?.trim() ?? "").replace(/^https:\/\/github\.com\//, "").replace(/\.git$/, "").split("/");
  if (!token || !owner || !name || rest.length > 0) return null;
  if (!env.VERCEL && env.ADMIN_SAVES_TO_GITHUB !== "1") return null;
  return { token, owner, name, branch: env.GITHUB_BRANCH?.trim() || "main" };
}

/** GitHub refused or couldn't be reached. The message never holds file contents. */
export class GitHubError extends Error {
  /** "auth": the token is wrong, expired or lacks access. "moved": the branch moved meanwhile. */
  kind: "auth" | "moved" | "other";
  constructor(message: string, kind: "auth" | "moved" | "other" = "other") {
    super(message);
    this.kind = kind;
  }
}

async function graphql<T>(settings: GitHubSettings, query: string, variables: object, fetcher: typeof fetch): Promise<T> {
  let response: Response;
  try {
    response = await fetcher("https://api.github.com/graphql", {
      method: "POST",
      headers: { Authorization: `Bearer ${settings.token}`, "Content-Type": "application/json", "User-Agent": "pratnakosha-admin" },
      body: JSON.stringify({ query, variables }),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new GitHubError("GitHub didn't answer.");
  }
  if (response.status === 401 || response.status === 403) throw new GitHubError(`GitHub refused the token (HTTP ${response.status}).`, "auth");
  const body = (await response.json().catch(() => null)) as { data?: T; errors?: Array<{ message: string; type?: string }> } | null;
  if (!response.ok || !body) throw new GitHubError(`GitHub answered HTTP ${response.status}.`);
  if (body.errors?.length) {
    const message = body.errors.map((error) => error.message).join("; ");
    if (/expected branch to point to|expectedHeadOid/i.test(message)) throw new GitHubError(message, "moved");
    if (body.errors.some((error) => error.type === "FORBIDDEN" || error.type === "NOT_FOUND") || /not accessible|permission/i.test(message)) {
      throw new GitHubError(message, "auth");
    }
    throw new GitHubError(message);
  }
  return body.data as T;
}

interface BlobObject {
  text?: string | null;
  isTruncated?: boolean;
  entries?: Array<{ name: string; type: string; object: BlobObject | null }>;
}

const blobText = (object: BlobObject | null | undefined, label: string): string | null => {
  if (!object) return null;
  if (object.isTruncated) throw new GitHubError(`${label} is too large to read through GitHub's API.`);
  return object.text ?? null;
};

/** The branch's latest commit, and the text of each path in it, or null where a file doesn't exist. */
export async function readFiles(
  settings: GitHubSettings,
  paths: string[],
  fetcher: typeof fetch = fetch
): Promise<{ head: string; texts: Array<string | null> }> {
  const fields = paths
    .map((_, index) => `f${index}: file(path: $p${index}) { object { ... on Blob { text isTruncated } } }`)
    .join("\n");
  const query = `query($owner: String!, $name: String!, $ref: String!${paths.map((_, index) => `, $p${index}: String!`).join("")}) {
    repository(owner: $owner, name: $name) { ref(qualifiedName: $ref) { target { ... on Commit { oid ${fields} } } } }
  }`;
  const variables: Record<string, string> = { owner: settings.owner, name: settings.name, ref: `refs/heads/${settings.branch}` };
  paths.forEach((path, index) => (variables[`p${index}`] = path));
  const data = await graphql<{ repository: { ref: { target: Record<string, unknown> & { oid: string } } | null } | null }>(
    settings,
    query,
    variables,
    fetcher
  );
  const target = data.repository?.ref?.target;
  if (!target) throw new GitHubError(`The branch ${settings.branch} wasn't found in ${settings.owner}/${settings.name}.`, "auth");
  return {
    head: target.oid,
    texts: paths.map((path, index) => blobText((target[`f${index}`] as { object: BlobObject } | null)?.object, path)),
  };
}

/** The branch's latest commit, and every file directly in a folder, by name. */
export async function readFolder(
  settings: GitHubSettings,
  folder: string,
  fetcher: typeof fetch = fetch
): Promise<{ head: string; files: Array<{ name: string; text: string }> }> {
  const query = `query($owner: String!, $name: String!, $ref: String!, $path: String!) {
    repository(owner: $owner, name: $name) { ref(qualifiedName: $ref) { target { ... on Commit { oid
      file(path: $path) { object { ... on Tree { entries { name type object { ... on Blob { text isTruncated } } } } } }
    } } } }
  }`;
  const data = await graphql<{
    repository: { ref: { target: { oid: string; file: { object: BlobObject } | null } } | null } | null;
  }>(settings, query, { owner: settings.owner, name: settings.name, ref: `refs/heads/${settings.branch}`, path: folder }, fetcher);
  const target = data.repository?.ref?.target;
  if (!target) throw new GitHubError(`The branch ${settings.branch} wasn't found in ${settings.owner}/${settings.name}.`, "auth");
  const files = (target.file?.object.entries ?? [])
    .filter((entry) => entry.type === "blob")
    .flatMap((entry) => {
      const text = blobText(entry.object, `${folder}/${entry.name}`);
      return text === null ? [] : [{ name: entry.name, text }];
    });
  return { head: target.oid, files };
}

/**
 * Commits the files in one commit on top of `head`. GitHub refuses with kind "moved" if the
 * branch has moved past `head`, so nothing committed meanwhile is ever overwritten.
 */
export async function commitFiles(
  settings: GitHubSettings,
  head: string,
  changes: Array<{ path: string; text: string }>,
  message: string,
  fetcher: typeof fetch = fetch,
  body = ""
): Promise<string> {
  const query = `mutation($input: CreateCommitOnBranchInput!) { createCommitOnBranch(input: $input) { commit { oid } } }`;
  const input = {
    branch: { repositoryNameWithOwner: `${settings.owner}/${settings.name}`, branchName: settings.branch },
    expectedHeadOid: head,
    message: body ? { headline: message, body } : { headline: message },
    fileChanges: { additions: changes.map((change) => ({ path: change.path, contents: Buffer.from(change.text, "utf8").toString("base64") })) },
  };
  const data = await graphql<{ createCommitOnBranch: { commit: { oid: string } } }>(settings, query, { input }, fetcher);
  return data.createCommitOnBranch.commit.oid;
}
