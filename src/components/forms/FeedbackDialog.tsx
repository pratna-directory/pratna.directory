"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { OPEN_ENTRY_DIALOG, type EntryDialogTab as Tab } from "@/components/entry/entryDialogEvent";
import { PILLARS, pillarOf, type Pillar } from "@/lib/site";
import { currentFeedbackEntry, type FeedbackContext } from "./feedbackContext";

// The forms load the first time someone opens the pop-up, not with every page.
const FeedbackDialogBody = dynamic(() => import("./FeedbackDialogBody"));

/** Pages where "this page" says nothing: the site as a whole, and the forms' own pages. */
const NO_PAGE = ["/", "/feedback", "/request"];

/** What the message would be about, from where the reader is as the pop-up opens. */
function contextHere(): FeedbackContext {
  const { pathname, search, hash } = window.location;
  let pillar = pillarOf(pathname);
  // On the homepage, the tab chosen is the pillar.
  const face = new URLSearchParams(search).get("face");
  if (pathname === "/" && face && face in PILLARS) pillar = face as Pillar;
  const entry = currentFeedbackEntry() ?? undefined;
  const page =
    entry || NO_PAGE.includes(pathname)
      ? undefined
      : { path: `${pathname}${search}${hash}`.slice(0, 300), title: document.title.replace(/\s+—\s+প্রত্ন\S*$/, "") };
  return { pillar, entry, page };
}

/**
 * The site's feedback pop-up, on every page: the top bar's button and an entry's panel open it (openEntryDialog). It
 * fits the pillar the reader is in, and the request for a new name, প্রত্নকোষ's, shows only there. Each form stays
 * mounted once opened, so closing by accident doesn't lose what's been typed; on another page it starts afresh.
 */
export default function FeedbackDialog() {
  const ref = useRef<HTMLDialogElement>(null);
  const [opened, setOpened] = useState<{ tab: Tab; context: FeedbackContext } | null>(null);

  useEffect(() => {
    const onOpen = (event: Event) => {
      event.preventDefault();
      const context = contextHere();
      const asked = (event as CustomEvent<Tab>).detail;
      setOpened({ tab: asked === "request" && context.pillar !== "kosha" ? "feedback" : asked, context });
      ref.current?.showModal();
    };
    window.addEventListener(OPEN_ENTRY_DIALOG, onOpen);
    return () => window.removeEventListener(OPEN_ENTRY_DIALOG, onOpen);
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label="মতামত / Feedback"
      // On mouse down rather than click, so dragging a text selection out of the box doesn't close it.
      onMouseDown={(event) => {
        if (event.target === ref.current) ref.current.close();
      }}
      className="entry-dialog m-auto max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-xl overflow-y-auto border border-stone-300 bg-ground text-[color:var(--color-ink)] dark:border-stone-700"
    >
      {opened && (
        <FeedbackDialogBody
          // A new page's message starts afresh; on the same page, what was typed is kept.
          key={opened.context.entry?.slug ?? opened.context.page?.path ?? opened.context.pillar ?? ""}
          {...opened}
          onTab={(tab) => setOpened((was) => was && { ...was, tab })}
          onClose={() => ref.current?.close()}
        />
      )}
    </dialog>
  );
}
