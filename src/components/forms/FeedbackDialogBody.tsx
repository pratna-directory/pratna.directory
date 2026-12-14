"use client";

import type { ReactNode } from "react";
import { X } from "lucide-react";
import T from "@/components/i18n/T";
import type { EntryDialogTab as Tab } from "@/components/entry/entryDialogEvent";
import FeedbackForm from "./FeedbackForm";
import RequestForm from "./RequestForm";
import RequestInstructions from "./RequestInstructions";
import type { FeedbackContext } from "./feedbackContext";

function TabButton({ tab, current, onSelect, children }: { tab: Tab; current: Tab; onSelect: (tab: Tab) => void; children: ReactNode }) {
  const active = tab === current;
  return (
    <button
      type="button"
      onClick={() => onSelect(tab)}
      aria-pressed={active}
      className={`inline-flex h-11 items-center focus-visible:-outline-offset-2 ${
        active ? "text-accent underline decoration-1 underline-offset-4" : "hover:text-accent"
      }`}
    >
      {children}
    </button>
  );
}

/**
 * The pop-up's forms: feedback, fitted to where it was opened, and in প্রত্নকোষ the request for a new name beside it.
 * Both stay mounted once shown, so switching between them keeps what's been typed.
 */
export default function FeedbackDialogBody({
  tab,
  context,
  onTab,
  onClose,
}: {
  tab: Tab;
  context: FeedbackContext;
  onTab: (tab: Tab) => void;
  onClose: () => void;
}) {
  const requests = context.pillar === "kosha";
  return (
    <div className="p-4 sm:p-6">
      <div className="mb-5 flex items-center justify-between gap-4 border-b border-stone-200 text-sm text-stone-600 dark:border-stone-800 dark:text-stone-400">
        <div className="flex gap-4">
          <TabButton tab="feedback" current={tab} onSelect={onTab}>
            <T bn="মতামত" en="Feedback" />
          </TabButton>
          {requests && (
            <TabButton tab="request" current={tab} onSelect={onTab}>
              <T bn="নতুন নামের অনুরোধ" en="Request a name" />
            </TabButton>
          )}
        </div>
        <button type="button" onClick={onClose} className="inline-flex h-8 w-8 shrink-0 items-center justify-center hover:text-accent">
          <X aria-hidden="true" className="h-4 w-4" />
          <span className="sr-only">
            <T bn="বন্ধ করুন" en="Close" />
          </span>
        </button>
      </div>

      <div hidden={tab !== "feedback"}>
        <FeedbackForm context={context} />
      </div>
      {requests && (
        <div hidden={tab !== "request"}>
          <RequestInstructions />
          <RequestForm />
        </div>
      )}
    </div>
  );
}
