import { notFound } from "next/navigation";
import {
  getAllEntries,
  getEntryBySlug,
  getTransliterationSatellite,
  getTranslationSatellite,
} from "@/lib/data/loader";
import EntryArticle, { entryJumpTargets, type EntryExtras } from "@/components/entry/EntryArticle";
import { EntryFeedbackPanel } from "@/components/entry/EntryFeedback";
import { FeedbackEntry } from "@/components/forms/feedbackContext";
import { JumpSidebar } from "@/components/entry/JumpNav";
import { linkedFrom } from "@/lib/data/catalog";
import { canonical, entryDescription, entryStructuredData, jsonForScript, OPEN_GRAPH } from "@/lib/seo";

interface EntryPageProps {
  params: Promise<{ slug: string }>;
}

// Only the entries listed below have pages. Anything else is a real 404, decided before the
// loading screen starts the response, which would otherwise send the not-found page as a 200.
export const dynamicParams = false;

export async function generateStaticParams() {
  return getAllEntries().map((entry) => ({ slug: entry.slug }));
}

export async function generateMetadata({ params }: EntryPageProps) {
  const { slug } = await params;
  const entry = getEntryBySlug(slug);
  if (!entry) return { title: "প্রত্নকোষ" };

  const name = [entry.headword.target_script.text, entry.headword.latin_script].filter(Boolean).join(" · ");
  const title = name ? `${name} — প্রত্নকোষ` : "প্রত্নকোষ";
  const description = entryDescription(entry);
  return {
    title,
    description,
    ...canonical(`/entry/${entry.slug}`),
    openGraph: {
      ...OPEN_GRAPH,
      type: "article",
      title,
      description,
      ...(entry.editorial?.created_at && { publishedTime: entry.editorial.created_at }),
      ...(entry.editorial?.updated_at && { modifiedTime: entry.editorial.updated_at }),
    },
  };
}

export default async function EntryPage({ params }: EntryPageProps) {
  const { slug } = await params;
  const entry = getEntryBySlug(slug);
  if (!entry) notFound();

  const allEntries = getAllEntries();
  const extras: EntryExtras = {
    transliterations: getTransliterationSatellite(entry.slug),
    translations: getTranslationSatellite(entry.slug),
    related: linkedFrom(allEntries, entry),
    knownSlugs: new Set(allEntries.map((other) => other.slug)),
  };
  const jumpTargets = entryJumpTargets(entry, extras);

  return (
    <main
      data-special={entry.special_theme || undefined}
      className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6"
    >
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonForScript(entryStructuredData(entry)) }} />
      <aside className="view-detailed hidden min-[1150px]:block">
        <JumpSidebar targets={jumpTargets} />
      </aside>
      <EntryArticle entry={entry} extras={extras} jumpTargets={jumpTargets} />
      <EntryFeedbackPanel />
      {/* The site's feedback pop-up offers to send feedback about this entry. */}
      <FeedbackEntry
        entry={{
          slug: entry.slug,
          bn: entry.headword.target_script.text,
          en: entry.headword.latin_script,
        }}
      />
    </main>
  );
}
