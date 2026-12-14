import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import type { StoredEntry } from "@/types/pratnakosha";
import { isAdmin } from "@/lib/admin/auth";
import { ADMIN_NAME, ADMIN_PATH } from "@/lib/admin/path";
import { contextFor, newEntry, readAllEntryFiles, readEntryFile, SLUG } from "@/lib/admin/store";
import { dataFiles } from "@/lib/admin/files";
import { getAllEntries, getTranslationSatellite, getTransliterationSatellite } from "@/lib/data/loader";
import { linkedFrom } from "@/lib/data/catalog";
import { prepareEntry } from "@/lib/data/prepare";
import EntryEditor from "@/components/admin/EntryEditor";
import StorageProblem from "@/components/admin/StorageProblem";
import { readReference, stageLanguageOptions } from "@/lib/admin/reference";

export const metadata: Metadata = { title: `${ADMIN_NAME} — প্রত্নকোষ`, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminEntryPage({ params }: { params: Promise<{ slug: string }> }) {
  if (!(await isAdmin())) redirect(ADMIN_PATH);
  const { slug } = await params;
  if (!SLUG.test(slug)) notFound();

  // On the live site these come from GitHub, so a save made minutes ago shows before it's deployed.
  const files = dataFiles();
  let loaded;
  try {
    loaded = await Promise.all([readEntryFile(slug, files), readAllEntryFiles(files), readReference(files)]);
  } catch (error) {
    return (
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
        <StorageProblem error={error} />
      </main>
    );
  }
  const [file, entries, reference] = loaded;
  const initial = file?.entry ?? newEntry(slug);
  const context = contextFor(entries);
  const published = getAllEntries();

  // Names that point here from other entries. A half-written entry may not prepare, and then has none.
  let related: ReturnType<typeof linkedFrom> = [];
  try {
    related = linkedFrom(published, prepareEntry(structuredClone(initial) as StoredEntry));
  } catch {
    related = [];
  }

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-16 sm:px-6">
      <EntryEditor
        slug={slug}
        initial={initial}
        base={file?.base ?? null}
        slugs={[...context.slugs]}
        publishedSlugs={[...context.publishedSlugs]}
        transliterations={getTransliterationSatellite(slug)}
        translations={getTranslationSatellite(slug)}
        related={related}
        languageOptions={stageLanguageOptions(reference.languages, entries)}
      />
    </main>
  );
}
