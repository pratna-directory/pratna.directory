"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import T from "@/components/i18n/T";
import { openEntryDialog, type EntryDialogTab as Tab } from "./entryDialogEvent";

const HREF: Record<Tab, string> = { feedback: "/feedback", request: "/request" };

const BUTTON = "inline-flex items-center justify-center gap-1.5 transition-colors focus-visible:outline-offset-2";
const OUTLINED = `${BUTTON} border border-accent text-accent hover:bg-accent hover:text-ground`;
const FILLED = `${BUTTON} border border-accent bg-accent text-ground hover:opacity-90`;

function DialogLink({ tab, className, children }: { tab: Tab; className: string; children: ReactNode }) {
  return (
    <Link href={HREF[tab]} onClick={(event) => openEntryDialog(event, tab)} className={className}>
      {children}
    </Link>
  );
}

/** Closes both views of an entry, where a reader has just finished checking it. It opens the site's pop-up (FeedbackDialog). */
export function EntryFeedbackPanel() {
  return (
    <aside className="mt-10 border-t border-stone-200 pt-6 dark:border-stone-800">
      <p className="font-bengali text-xl">
        <T bn="কোনো ভুল চোখে পড়েছে, বা নতুন সূত্র জানেন?" en="Spotted a mistake, or know a source?" />
      </p>
      <div className="mt-3 flex flex-wrap gap-2 text-sm">
        <DialogLink tab="feedback" className={`${FILLED} h-10 px-4`}>
          <T bn="মতামত দিন" en="Send feedback" />
        </DialogLink>
        <DialogLink tab="request" className={`${OUTLINED} h-10 px-4`}>
          <T bn="নতুন নামের অনুরোধ" en="Request a new name" />
        </DialogLink>
      </div>
    </aside>
  );
}
