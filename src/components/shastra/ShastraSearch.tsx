"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import T from "@/components/i18n/T";
import Writing from "@/components/brand/Writing";
import { useLang } from "@/components/i18n/LanguageProvider";
import { getScriptProfile } from "@/lib/scripts/registry";
import { onDemandFor } from "@/lib/fonts/onDemand";
import { romanToDeva } from "@/lib/shastra/iast";
import { showSanskrit, type SanskritScript, type VaMode } from "@/lib/shastra/indic";
import { GROUP_CODES, KIND_CODES, LANG_CODES, MODE_CODES, PART_CODES, WORK_CODES, type Named } from "@/lib/shastra/search-codes";
import type { SearchVersion } from "@/lib/shastra/search-build";
import type { SearchHit, SearchResponse } from "@/lib/shastra/search-index";
import type { Snippet } from "@/lib/shastra/search-snippet";
import type { ISO15924ScriptCode } from "@/types/pratnakosha";
import ShastraSearchBar, { searchHref } from "./ShastraSearchBar";

const SANSKRIT_KEY = "pratnakosha-shastra-sanskrit";
const SANSKRIT_LANGS: Record<SanskritScript, { code: ISO15924ScriptCode; lang: string }> = {
  beng: { code: "Beng", lang: "sa-Beng" },
  deva: { code: "Deva", lang: "sa" },
  iast: { code: "Latn", lang: "sa-Latn" },
};

/** A query without its book and group codes, to narrow it to another book instead. */
const withoutWorks = (query: string) =>
  query
    .split(/\s+/)
    .filter((token) => {
      const code = token.toLowerCase().replace(/^\//, "");
      return !token.startsWith("/") || ![...WORK_CODES, ...GROUP_CODES].some((each) => each.code === code || code.startsWith(`${each.code}.`));
    })
    .join(" ");

type Result = SearchHit & { snippet?: Snippet | null };

/**
 * The search's results for the query in the address: how many passages match, in which books (each a filter), and
 * each passage with its citation and the words around its match. Sanskrit and Pali show in the script chosen in
 * the reader. Thirty at a time, with more on request.
 */
export default function ShastraSearch({ sections }: { sections: Named[] }) {
  const query = useSearchParams().get("q") ?? "";
  const { lang } = useLang();
  const [response, setResponse] = useState<SearchResponse | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [sanskrit, setSanskrit] = useState<{ script: SanskritScript; va: VaMode }>({ script: "beng", va: "va" });

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(SANSKRIT_KEY) ?? "null");
      // IAST was once a choice of the reader's script switch; it's a column of its own now, so search shows Bengali script.
      if (saved && saved.script in SANSKRIT_LANGS && saved.script !== "iast") setSanskrit({ script: saved.script, va: saved.va ?? "va" });
    } catch {
      // Storage can be blocked; then Bengali script shows.
    }
  }, []);

  /** A page of matches, then the words around each. */
  const fetchPage = async (offset: number): Promise<{ response: SearchResponse; results: Result[] }> => {
    const found = (await fetch(`/api/shastra/search?q=${encodeURIComponent(query)}&offset=${offset}`).then((reply) => {
      if (!reply.ok) throw new Error(String(reply.status));
      return reply.json();
    })) as SearchResponse;
    let snippets: Array<Snippet | null> = [];
    if (found.hits.length) {
      snippets = await fetch("/api/shastra/snippets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ q: query, items: found.hits.map((hit) => ({ slug: hit.slug, ref: hit.ref, passage: hit.passage, version: hit.versions[0] })) }),
      })
        .then((reply) => (reply.ok ? reply.json() : { snippets: [] }))
        .then((body) => body.snippets ?? [])
        .catch(() => []);
    }
    return { response: found, results: found.hits.map((hit, index) => ({ ...hit, snippet: snippets[index] })) };
  };

  useEffect(() => {
    let current = true;
    setResponse(null);
    setResults([]);
    setFailed(false);
    if (!query.trim()) return;
    setLoading(true);
    fetchPage(0)
      .then((page) => {
        if (!current) return;
        setResponse(page.response);
        setResults(page.results);
      })
      .catch(() => current && setFailed(true))
      .finally(() => current && setLoading(false));
    return () => {
      current = false;
    };
    // fetchPage reads only the query.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const more = () => {
    setLoading(true);
    fetchPage(results.length)
      .then((page) => setResults((before) => [...before, ...page.results]))
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));
  };

  const narrowed = withoutWorks(query);
  const filtered = narrowed !== query.split(/\s+/).join(" ");

  return (
    <div>
      {/* Keyed by the query, so the bar shows a query reached by a link. */}
      <ShastraSearchBar key={query} initial={query ? `${query} ` : ""} codes={sections} autoFocus={!query} />

      {response?.unknown.length ? (
        <p className="mt-3 text-sm text-accent">
          <T bn={`এই সংকেত চেনা গেল না: ${response.unknown.join(" ")}। নিচের তালিকা দেখুন।`} en={`Codes not recognised: ${response.unknown.join(" ")}. See the list below.`} />
        </p>
      ) : null}

      {response?.error === "empty" && (
        <p className="mt-6 text-sm text-muted">
          <T bn="সংকেতের সঙ্গে অন্তত একটি শব্দ দিন।" en="Add at least one word to the codes." />
        </p>
      )}
      {response?.error === "short" && (
        <p className="mt-6 text-sm text-muted">
          <T bn="অন্তত দুই অক্ষরের একটি শব্দ দিন।" en="Give a word of at least two letters." />
        </p>
      )}
      {failed && (
        <p className="mt-6 text-sm text-accent">
          <T bn="খোঁজা গেল না। একটু পরে আবার চেষ্টা করুন।" en="The search didn't go through. Please try again in a moment." />
        </p>
      )}

      {response && !response.error && (
        <>
          <p className="mt-6 text-sm text-muted">
            {response.total === 0 ? (
              <T bn="কিছু মেলেনি।" en="Nothing found." />
            ) : (
              <T bn={`${response.total.toLocaleString("bn-BD")}টি অংশে মিলেছে`} en={`Found in ${response.total.toLocaleString("en")} ${response.total === 1 ? "passage" : "passages"}`} />
            )}
          </p>
          {(response.works.length > 1 || filtered) && (
            <ul className="mt-3 flex flex-wrap gap-2 text-sm">
              {filtered && (
                <li>
                  <Link href={searchHref(narrowed)} className="inline-flex h-8 items-center border border-stone-300 px-2.5 hover:border-accent hover:text-accent dark:border-stone-700">
                    <T bn="সব গ্রন্থে" en="Every book" />
                  </Link>
                </li>
              )}
              {response.works.map((work) => (
                <li key={work.slug}>
                  <Link
                    href={searchHref(`${narrowed} /${work.code}`)}
                    aria-current={filtered && response.works.length === 1 ? "true" : undefined}
                    className={`inline-flex h-8 items-center gap-2 border px-2.5 ${
                      filtered && response.works.length === 1
                        ? "border-accent bg-accent text-ground"
                        : "border-stone-300 hover:border-accent hover:text-accent dark:border-stone-700"
                    }`}
                  >
                    <T bn={work.title.bn} en={work.title.en} />
                    <span className="font-mono text-xs opacity-70">{lang === "bn" ? work.count.toLocaleString("bn-BD") : work.count.toLocaleString("en")}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <ol className="mt-6">
            {results.map((result) => (
              <ResultItem key={`${result.slug}/${result.ref.join("/")}/${result.passage}`} result={result} versions={response.versionInfo[result.slug] ?? []} sanskrit={sanskrit} />
            ))}
          </ol>

          {results.length < response.total && (
            <button
              type="button"
              onClick={more}
              disabled={loading}
              className="mt-6 inline-flex h-9 items-center border border-stone-300 px-4 text-sm transition-colors hover:border-accent hover:bg-accent hover:text-ground disabled:opacity-50 dark:border-stone-700"
            >
              <T
                bn={`আরও দেখুন (${(response.total - results.length).toLocaleString("bn-BD")}টি বাকি)`}
                en={`Show more (${(response.total - results.length).toLocaleString("en")} left)`}
              />
            </button>
          )}
        </>
      )}

      {loading && (
        <Writing searching>
          <T bn="খোঁজা হচ্ছে…" en="Searching…" />
        </Writing>
      )}

      <CodeGuide />
    </div>
  );
}

/** A reader's address with the version to show (?v=), before its passage's #p. */
const withVersion = (href: string, version: string | undefined) => {
  if (!version) return href;
  const [path, hash] = href.split("#");
  return `${path}${path.includes("?") ? "&" : "?"}v=${encodeURIComponent(version)}${hash ? `#${hash}` : ""}`;
};

/** A match: where it is, linked to it in the reader, and the words around it. */
function ResultItem({ result, versions, sanskrit }: { result: Result; versions: SearchVersion[]; sanskrit: { script: SanskritScript; va: VaMode } }) {
  const version = versions.find((each) => each.id === result.versions[0]);
  const others = result.versions.length - 1;
  return (
    <li className="border-t border-stone-200 py-4 dark:border-stone-800">
      {/* To the passage, in the version the words were found in (the reader shows it, ?v=). */}
      <Link href={withVersion(result.href, result.versions[0])} className="group block">
        <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
          <span className="text-accent group-hover:underline">
            <T bn={result.work.bn} en={result.work.en} />
            {result.label.en && (
              <>
                {" "}
                <T bn={result.label.bn} en={result.label.en} />
              </>
            )}
          </span>
          <span className="text-muted">
            <T bn={result.chapter.bn} en={result.chapter.en} />
          </span>
        </p>
        {result.snippet && version ? <SnippetText snippet={result.snippet} version={version} sanskrit={sanskrit} /> : null}
        {version && (
          <p className="mt-1 text-[11px] text-muted">
            <T bn={version.label.bn} en={version.label.en} />
            {others > 0 && <T bn={`, আরও ${others.toLocaleString("bn-BD")}টি সংস্করণে`} en={`, and ${others} more ${others === 1 ? "version" : "versions"}`} />}
          </p>
        )}
      </Link>
    </li>
  );
}

/** The words around a match, in their version's script and direction, the matching words marked. */
function SnippetText({ snippet, version, sanskrit }: { snippet: Snippet; version: SearchVersion; sanskrit: { script: SanskritScript; va: VaMode } }) {
  const shown = version.sanskrit ? SANSKRIT_LANGS[sanskrit.script] : null;
  const profile = getScriptProfile((shown?.code ?? version.script) as ISO15924ScriptCode);
  const font = onDemandFor(profile.code);
  const show = (word: string) =>
    version.sanskrit ? showSanskrit(version.romanized ? romanToDeva(word) : word, sanskrit.script, sanskrit.va, version.padapatha) : word;
  return (
    <p
      lang={shown ? shown.lang.replace(/^sa/, version.lang) : version.lang}
      dir={version.direction === "rtl" ? "rtl" : undefined}
      className={`${profile.cssClass} !block mt-1.5 text-[1.05rem] text-ink`}
      style={font && { fontFamily: font.fontFamily }}
    >
      {font && <link rel="stylesheet" href={font.stylesheet} precedence="default" />}
      {snippet.before && "… "}
      {snippet.words.map((word, index) => (
        <span key={index}>
          {index > 0 && " "}
          {word.hit ? <mark className="bg-transparent text-accent underline decoration-1 underline-offset-[0.25em]">{show(word.t)}</mark> : show(word.t)}
        </span>
      ))}
      {snippet.after && " …"}
    </p>
  );
}

/** What each code does, as a list to look up, with examples. */
function CodeGuide() {
  const { lang } = useLang();
  const groups: Array<{ title: { bn: string; en: string }; codes: Named[] }> = [
    { title: { bn: "গ্রন্থ", en: "Books" }, codes: WORK_CODES },
    { title: { bn: "গ্রন্থের দল", en: "Groups of books" }, codes: GROUP_CODES },
    { title: { bn: "গ্রন্থের ভেতরের গ্রন্থ আর খিল", en: "Texts within books, and khila" }, codes: PART_CODES },
    { title: { bn: "ভাষা", en: "Languages" }, codes: LANG_CODES },
    { title: { bn: "মূল পাঠ না অনুবাদ", en: "Original or translation" }, codes: KIND_CODES },
    { title: { bn: "মেলানোর ধরন", en: "Matching" }, codes: MODE_CODES },
  ];
  const examples: Array<{ q: string; bn: string; en: string }> = [
    { q: "ধর্মক্ষেত্রে /gita", bn: "গীতায় একটি শব্দ, বাংলা হরফে লিখে", en: "A word in the Gītā, typed in Bengali script" },
    { q: "agnim ile /rv /orig", bn: "ঋগ্বেদের মূল পাঠে, রোমান হরফে লিখে", en: "In the Ṛgveda's original, typed in Roman letters" },
    { q: "\"in the beginning\" /tanakh.gen /en", bn: "বাক্যাংশ, তানাখের আদিপুস্তকের ইংরেজি অনুবাদে", en: "A phrase, in the English of Genesis in the Tanakh" },
    { q: "light -darkness /tanakh /en", bn: "একটি শব্দ আছে কিন্তু অন্যটি নেই, তানাখের ইংরেজি অনুবাদে", en: "One word but not another, in the Tanakh's English" },
    { q: "dhamma /tipitaka.dn /word", bn: "দীঘনিকায়ে পুরো শব্দ হিসেবে", en: "As a whole word, in the Dīgha Nikāya" },
  ];
  return (
    <details className="mt-12 border-t border-stone-200 pt-5 text-sm dark:border-stone-800">
      <summary className="cursor-pointer text-muted hover:text-accent">
        <T bn="কীভাবে খুঁজবেন: সংকেতের তালিকা" en="How to search: the codes" />
      </summary>
      <div className="mt-4 space-y-6">
        <div className="space-y-2 text-stone-700 dark:text-stone-300">
          <p>
            <T
              bn="সব শব্দ একই শ্লোক বা অনুচ্ছেদে খোঁজা হয়। উদ্ধৃতিচিহ্নে (“…”) দেওয়া বাক্যাংশ যেমন আছে তেমনই খোঁজা হয়; শব্দের আগে বিয়োগচিহ্ন (-) দিলে সেই শব্দ যেখানে আছে তা বাদ যায়। সংস্কৃত আর পালি বাংলা, দেবনাগরী বা রোমান যে-কোনো হরফে লেখা যায়; মাত্রা, স্বরচিহ্ন আর বড়-ছোট হাতের অক্ষর ধরা হয় না, ব আর ৱ এক।"
              en="Every word is looked for in the same verse or paragraph. A phrase in quotes (“…”) is looked for as it stands; a minus before a word (-) leaves out passages that have it. Sanskrit and Pali can be typed in Bengali, Devanagari or Roman letters; marks, accents and capitals don't count, and b and v are the same."
            />
          </p>
          <p>
            <T
              bn="শব্দের সঙ্গে স্ল্যাশ-সংকেত দিলে খোঁজ সংকুচিত হয়: বারে / লিখলেই সংকেতগুলো দেখা যাবে। এক ধরনের কয়েকটি সংকেত দিলে (যেমন /rv /avs) যে-কোনোটিতে খোঁজা হয়। কোনো গ্রন্থের অংশে খুঁজতে তার সংকেতের পরে বিন্দু দিয়ে অংশের সংকেত দিন: /mbh.6, /tanakh.gen, /tipitaka.dn।"
              en="Slash codes with the words narrow the search: type / in the bar to see them. Several codes of one kind (/rv /avs) search any of them. To search a part of a book, add the part's code after the book's, with a dot: /mbh.6, /tanakh.gen, /tipitaka.dn."
            />
          </p>
        </div>
        <div>
          <h3 className="text-xs text-muted">
            <T bn="উদাহরণ" en="Examples" />
          </h3>
          <ul className="mt-2 space-y-1.5">
            {examples.map((example) => (
              <li key={example.q} className="flex flex-wrap items-baseline gap-x-3">
                <Link href={searchHref(example.q)} className="font-mono text-xs text-accent hover:underline">
                  {example.q}
                </Link>
                <span className="text-muted">{example[lang]}</span>
              </li>
            ))}
          </ul>
        </div>
        {groups.map((group) => (
          <div key={group.title.en}>
            <h3 className="text-xs text-muted">
              <T bn={group.title.bn} en={group.title.en} />
            </h3>
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
              {group.codes.map((each) => (
                <div key={each.code} className="contents">
                  <dt className="font-mono text-xs leading-6">/{each.code}</dt>
                  <dd className="leading-6">{each[lang]}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </details>
  );
}
