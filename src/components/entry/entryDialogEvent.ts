import type { MouseEvent } from "react";

/** Its own file because the topbar needs this on every page, and shouldn't load the forms with it. The pop-up is FeedbackDialog, in the layout. */
export type EntryDialogTab = "feedback" | "request";

export const OPEN_ENTRY_DIALOG = "pratnakosha-open-entry-dialog";

/**
 * For a link to the standalone forms: opens the site's pop-up instead. Clicks meant for a new tab, and pages whose
 * script hasn't run, follow the link as usual.
 */
export function openEntryDialog(event: MouseEvent, tab: EntryDialogTab) {
  if (event.metaKey || event.ctrlKey || event.shiftKey) return;
  const unhandled = window.dispatchEvent(new CustomEvent(OPEN_ENTRY_DIALOG, { detail: tab, cancelable: true }));
  if (!unhandled) event.preventDefault();
}
