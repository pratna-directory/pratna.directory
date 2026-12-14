"use client";

import { useEffect } from "react";
import type { Pillar } from "@/lib/site";

/** An entry, as the feedback form names it: the pop-up on its page offers to send feedback about it. */
export interface CurrentEntry {
  slug: string;
  bn: string;
  en: string;
}

/** What a message is about, worked out when the pop-up opens: the page's pillar, its entry, or the page itself. */
export interface FeedbackContext {
  pillar: Pillar | null;
  entry?: CurrentEntry;
  page?: { path: string; title: string };
}

let current: CurrentEntry | null = null;

/** The entry whose page is open, if one is: the pop-up reads it as it opens. */
export const currentFeedbackEntry = () => current;

/** Put on an entry's page, so the site's feedback pop-up knows the entry; nothing is drawn. */
export function FeedbackEntry({ entry }: { entry: CurrentEntry }) {
  const { slug, bn, en } = entry;
  useEffect(() => {
    current = { slug, bn, en };
    return () => {
      current = null;
    };
  }, [slug, bn, en]);
  return null;
}
