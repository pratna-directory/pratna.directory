import type { Metadata } from "next";
import Link from "next/link";
import { adminConfigured, isAdmin } from "@/lib/admin/auth";
import { ADMIN_NAME, ADMIN_PATH } from "@/lib/admin/path";
import { signOutAction } from "@/lib/admin/actions";
import { readAllEntryFiles } from "@/lib/admin/store";
import { isPublished } from "@/lib/data/prepare";
import { NewEntryForm, SignInForm } from "@/components/admin/AdminForms";
import PushPanel from "@/components/admin/PushPanel";
import StorageProblem from "@/components/admin/StorageProblem";
import { dataFiles, isStaged } from "@/lib/admin/files";

export const metadata: Metadata = { title: `${ADMIN_NAME} — প্রত্নকোষ`, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
      <h1 className="mb-6 font-bengali text-3xl text-accent">{ADMIN_NAME}</h1>
      {children}
    </main>
  );
}

export default async function AdminPage() {
  if (!adminConfigured()) {
    return (
      <Shell>
        <p className="max-w-prose text-sm leading-relaxed">
          No admin password is set, so nobody can sign in. Add a line like{" "}
          <code className="font-mono">ADMIN_PASSWORD=your-long-password</code> to <code className="font-mono">.env.local</code> in
          the project folder, or to the host&rsquo;s environment settings on the live site. The dev server picks it up without a
          restart. In <code className="font-mono">.env.local</code>, write each <code className="font-mono">$</code> as{" "}
          <code className="font-mono">\$</code>, or it&rsquo;s read as the name of another setting.
        </p>
      </Shell>
    );
  }
  if (!(await isAdmin())) {
    return (
      <Shell>
        <SignInForm />
      </Shell>
    );
  }

  const files = dataFiles();
  let loaded;
  try {
    const read = await readAllEntryFiles(files);
    loaded = [read, isStaged(files) ? await files.pending() : null] as const;
  } catch (error) {
    return (
      <Shell>
        <StorageProblem error={error} />
        <form action={signOutAction} className="mt-10">
          <button type="submit" className="text-sm text-muted hover:text-accent">
            Sign out
          </button>
        </form>
      </Shell>
    );
  }
  const [all, waiting] = loaded;
  const entries = all.sort((a, b) => String(b.editorial?.updated_at ?? "").localeCompare(String(a.editorial?.updated_at ?? "")));

  return (
    <Shell>
      {/* Only on the live site, where saves wait to be pushed. On your computer they go to the files. */}
      {waiting && <PushPanel waiting={waiting.map(({ path, label, saved_at }) => ({ path, label, saved_at }))} />}
      <NewEntryForm slugs={entries.map((entry) => entry.slug)} />
      <p className="mt-4 text-sm">
        <Link href={`${ADMIN_PATH}/languages`} className="text-accent hover:underline">
          Languages and terms
        </Link>
        <span className="text-muted">: language codes, and Bengali names for languages, families and periods</span>
      </p>
      <table className="mt-8 w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-muted">
            <th className="py-1.5 pr-3 font-normal">Entry</th>
            <th className="py-1.5 pr-3 font-normal">Shown</th>
            <th className="hidden py-1.5 pr-3 font-normal sm:table-cell">Status</th>
            <th className="py-1.5 font-normal">Updated</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
          {entries.map((entry) => (
            <tr key={entry.slug}>
              <td className="py-2 pr-3">
                <Link href={`${ADMIN_PATH}/entry/${entry.slug}`} className="hover:text-accent hover:underline">
                  <span className="font-bengali text-base">{entry.headword?.target_script?.text || entry.slug}</span>{" "}
                  <span className="text-muted">{entry.headword?.latin_script}</span>
                </Link>
              </td>
              <td className="py-2 pr-3">{isPublished(entry) ? "Yes" : <span className="text-accent">Unpublished</span>}</td>
              <td className="hidden py-2 pr-3 text-muted sm:table-cell">{String(entry.status ?? "").replace(/_/g, " ")}</td>
              <td className="whitespace-nowrap py-2 text-muted">{String(entry.editorial?.updated_at ?? "").slice(0, 10)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <form action={signOutAction} className="mt-10">
        <button type="submit" className="text-sm text-muted hover:text-accent">
          Sign out
        </button>
      </form>
    </Shell>
  );
}
