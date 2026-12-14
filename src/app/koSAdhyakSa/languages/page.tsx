import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin/auth";
import { ADMIN_NAME, ADMIN_PATH } from "@/lib/admin/path";
import { languageUsage, missingTerms, readReference } from "@/lib/admin/reference";
import { readAllEntryFiles } from "@/lib/admin/store";
import { dataFiles } from "@/lib/admin/files";
import ReferenceEditor from "@/components/admin/ReferenceEditor";
import StorageProblem from "@/components/admin/StorageProblem";

export const metadata: Metadata = { title: `${ADMIN_NAME} — প্রত্নকোষ`, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function LanguagesAdminPage() {
  if (!(await isAdmin())) redirect(ADMIN_PATH);
  const files = dataFiles();
  let loaded;
  try {
    loaded = await Promise.all([readReference(files), readAllEntryFiles(files)]);
  } catch (error) {
    return (
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
        <StorageProblem error={error} />
      </main>
    );
  }
  const [{ languages, terms, base }, entries] = loaded;
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-16 sm:px-6">
      <ReferenceEditor
        initialLanguages={languages}
        initialTerms={terms}
        initialBase={base}
        usage={languageUsage(entries)}
        missing={missingTerms(languages, entries)}
      />
    </main>
  );
}
