import { WriteError } from "@/lib/admin/files";

/**
 * What the admin page shows when it can't read the data, instead of an error page: on the live site
 * that's almost always the GitHub token, which has to be allowed to see the repository.
 */
export default function StorageProblem({ error }: { error: unknown }) {
  const github = error instanceof WriteError && error.reason === "github";
  const repo = process.env.GITHUB_REPO?.trim() || "(GITHUB_REPO isn't set)";
  return (
    <div className="max-w-prose space-y-3 border border-accent p-4 text-sm leading-relaxed">
      {github ? (
        <>
          <p>
            GitHub won&rsquo;t let this site read <code className="font-mono">{repo}</code>. The repository is private, so GitHub
            answers as if it doesn&rsquo;t exist to a token that hasn&rsquo;t been given access to it.
          </p>
          <p>
            Check the token in Vercel&rsquo;s <code className="font-mono">GITHUB_TOKEN</code>: on GitHub, under Settings → Developer
            settings → Personal access tokens → Fine-grained tokens, its <strong>Resource owner</strong> must be the repository&rsquo;s
            owner, <strong>Repository access</strong> must include this repository, and <strong>Contents</strong> must be Read and
            write. Also check <code className="font-mono">GITHUB_REPO</code> is spelled exactly as on GitHub. After changing either
            on Vercel, redeploy.
          </p>
        </>
      ) : (error as { code?: string })?.code === "REDIS" ? (
        <p>
          The admin page can&rsquo;t reach Redis, where saves wait to be pushed. On Vercel, check that the Upstash Redis database
          under Storage is still connected to this project, then redeploy.
        </p>
      ) : (
        <p>The admin page couldn&rsquo;t read the entries. Try again in a moment; if it keeps happening, check the server&rsquo;s logs.</p>
      )}
      <p className="text-xs text-muted">{error instanceof Error ? error.message : String(error)}</p>
    </div>
  );
}
