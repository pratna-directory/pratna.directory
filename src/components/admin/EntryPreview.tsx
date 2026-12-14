"use client";

/* eslint-disable @typescript-eslint/no-explicit-any -- previews whatever the editor holds */
import { Component, useMemo, type ReactNode } from "react";
import type { StoredEntry } from "@/types/pratnakosha";
import type { NameRef } from "@/lib/data/catalog";
import { prepareEntry } from "@/lib/data/prepare";
import EntryArticle from "@/components/entry/EntryArticle";

/** Shows what went wrong instead of a blank screen, and tries again when the entry changes. */
export class PreviewBoundary extends Component<{ children: ReactNode; resetKey: string }, { error: string; key: string }> {
  state = { error: "", key: this.props.resetKey };

  static getDerivedStateFromError(error: Error) {
    return { error: error.message };
  }

  static getDerivedStateFromProps(props: { resetKey: string }, state: { error: string; key: string }) {
    return props.resetKey === state.key ? null : { error: "", key: props.resetKey };
  }

  render() {
    if (this.state.error) return <PreviewProblem message={this.state.error} />;
    return this.props.children;
  }
}

function PreviewProblem({ message }: { message: string }) {
  return (
    <p className="border border-stone-300 p-3 text-sm dark:border-stone-700">
      The preview can&rsquo;t show this yet: {message}
    </p>
  );
}

/** The entry as readers will see it, from the editor's unsaved state. */
export default function EntryPreview({
  entry,
  transliterations,
  translations,
  related,
  knownSlugs,
}: {
  entry: any;
  transliterations: any;
  translations: any;
  related: NameRef[];
  knownSlugs: string[];
}) {
  const json = JSON.stringify(entry);
  const prepared = useMemo(() => {
    try {
      return { entry: prepareEntry(JSON.parse(json) as StoredEntry) };
    } catch (error) {
      return { error: (error as Error).message };
    }
  }, [json]);
  const known = useMemo(() => new Set(knownSlugs), [knownSlugs]);

  if (!prepared.entry) return <PreviewProblem message={prepared.error ?? "unknown error"} />;
  return (
    // Special themes recolour the whole screen, as on the real page.
    <div data-special={entry.special_theme || undefined}>
      <PreviewBoundary resetKey={json}>
        <EntryArticle entry={prepared.entry} extras={{ transliterations, translations, related, knownSlugs: known }} />
      </PreviewBoundary>
    </div>
  );
}
