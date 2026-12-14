"use client";

import { useActionState, useState } from "react";
import T from "@/components/i18n/T";
import { submitFeedback, type FormState } from "@/lib/submissions/actions";
import { PILLARS, SUBMISSIONS_OPEN, type Pillar } from "@/lib/site";
import type { FeedbackContext } from "./feedbackContext";
import {
  AgainButton,
  BotTrap,
  Field,
  FormErrorNotice,
  Repeatable,
  SavedNotice,
  SubmitButton,
  useFocusFirstError,
} from "./fields";

const INITIAL: FormState = { status: "idle", values: {}, fieldErrors: {} };

const KINDS = [
  { value: "general", bn: "সাধারণ মতামত", en: "General feedback" },
  { value: "question", bn: "প্রশ্ন", en: "Question" },
];

/** What the message box asks for, by what the message is about: the site as a whole, or one pillar. */
const HINTS: Record<Pillar | "", { bn: string; en: string }> = {
  "": {
    bn: "ভুল, প্রস্তাব, প্রশ্ন বা অন্য যেকোনো কথা।",
    en: "A mistake, a suggestion, a question or anything else.",
  },
  shastra: {
    bn: "পাঠ বা অনুবাদে ভুল, যোগ করার মতো কোনো গ্রন্থ বা সংস্করণ, বা প্রশ্ন। কোনো শ্লোক বা অনুচ্ছেদ নিয়ে লিখলে তার ঠিকানা দিন, যেমন ঋগ্বেদ ১.১.১।",
    en: "A mistake in a text or a translation, a work or version to add, or a question. If it's about a verse or passage, give its reference, such as Ṛgveda 1.1.1.",
  },
  kosha: {
    bn: "ভুল, সংশোধন, নতুন সূত্র, প্রশ্ন বা অন্য যেকোনো কথা। সূত্র দিলে বই ও পৃষ্ঠা উল্লেখ করুন।",
    en: "A mistake, a correction, a new source, a question or anything else. If you cite a source, give the book and page.",
  },
  krama: {
    bn: "কোনো ঘটনা, তারিখ বা উৎসে ভুল, বা যোগ করার মতো কোনো ঘটনা। সূত্র দিলে বই ও পৃষ্ঠা উল্লেখ করুন।",
    en: "A mistake in an event, a date or a source, or an event to add. If you cite a source, give the book and page.",
  },
  lipi: {
    bn: "কোনো অক্ষর, তার নাম, ফন্ট বা দেখানোয় ভুল, বা কোনো লিপি নিয়ে প্রস্তাব।",
    en: "A mistake in a character, its name, a font or how it's shown, or a suggestion about a script.",
  },
};

/** The choices of what it's about: প্রত্ন as a whole, then the pillars in their order. */
const ABOUT: Array<{ value: Pillar | ""; bn: string; en: string }> = [
  { value: "", bn: "পুরো প্রত্ন", en: "Pratna as a whole" },
  ...(Object.keys(PILLARS) as Pillar[]).map((id) => ({ value: id, bn: PILLARS[id].bn, en: PILLARS[id].en })),
];

function Form({ context, onAgain }: { context?: FeedbackContext; onAgain: () => void }) {
  const [state, action, pending] = useActionState(submitFeedback, INITIAL);
  const formRef = useFocusFirstError(state);
  const kind = state.values.kind || "general";
  const entry = context?.entry;
  const page = context?.page;
  const aboutEntry = state.status === "idle" || state.values.entry === entry?.slug;
  const aboutPage = state.status === "idle" || state.values.page === page?.path;
  // Starts at the pillar the reader is in; the message box's hint follows the choice.
  const [about, setAbout] = useState<Pillar | "">(context?.pillar ?? "");

  if (state.status === "saved") {
    return (
      <SavedNotice>
        <p className="font-bengali text-xl">
          <T bn="বার্তাটি পেয়েছি। ধন্যবাদ।" en="Message received. Thank you." />
        </p>
        <AgainButton onClick={onAgain} />
      </SavedNotice>
    );
  }

  return (
    <form ref={formRef} action={action} className="relative space-y-4">
      <BotTrap />

      <fieldset>
        <legend className="mb-1 text-sm">
          <T bn="ধরন" en="Type" />
        </legend>
        <div className="flex flex-wrap gap-x-5">
          {KINDS.map((option) => (
            <label key={option.value} className="inline-flex h-9 items-center gap-2">
              <input type="radio" name="kind" value={option.value} defaultChecked={kind === option.value} />
              <T bn={option.bn} en={option.en} />
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-1 text-sm">
          <T bn="কোন অংশ নিয়ে" en="About" />
        </legend>
        <div className="flex flex-wrap gap-x-5">
          {ABOUT.map((option) => (
            <label key={option.value} className="inline-flex h-9 items-center gap-2">
              <input type="radio" name="pillar" value={option.value} checked={about === option.value} onChange={() => setAbout(option.value)} />
              <T bn={option.bn} en={option.en} />
            </label>
          ))}
        </div>
      </fieldset>

      {entry && (
        <label className="flex min-h-9 items-center gap-2">
          <input type="checkbox" name="entry" value={entry.slug} defaultChecked={aboutEntry} />
          <T bn={`এটি ‘${entry.bn}’ ভুক্তি নিয়ে`} en={`This is about the entry “${entry.en}”`} />
        </label>
      )}
      {page && (
        <label className="flex min-h-9 items-start gap-2 py-1.5">
          <input type="checkbox" name="page" value={page.path} defaultChecked={aboutPage} className="mt-1.5" />
          <T bn={`এটি এই পাতা নিয়ে: ‘${page.title}’`} en={`This is about this page: “${page.title}”`} />
        </label>
      )}

      <Field
        name="message"
        label={{ bn: "আপনার বার্তা", en: "Your message" }}
        hint={HINTS[about]}
        multiline
        state={state}
      />
      <Field name="name" label={{ bn: "আপনার নাম", en: "Your name" }} optional autoComplete="name" state={state} />
      <Field
        name="email"
        label={{ bn: "ইমেইল", en: "Email" }}
        hint={{ bn: "উত্তর চাইলে দিন।", en: "If you'd like a reply." }}
        optional
        type="email"
        inputMode="email"
        autoComplete="email"
        state={state}
      />

      <p className="text-xs text-muted">
        <T
          bn="আপনার বার্তা আমাদের ডেটাবেসে রাখা হয়, এবং একটি ব্যক্তিগত টেলিগ্রাম চ্যাটে সম্পাদকদের কাছে পাঠানো হয়। নাম ও ইমেইল প্রকাশ করা হবে না।"
          en="Your message is kept in our database, and sent to the editors in a private Telegram chat. Your name and email are never published."
        />
      </p>

      <div className="space-y-3 pt-2">
        <FormErrorNotice error={state.formError ?? (SUBMISSIONS_OPEN ? undefined : "closed")} />
        <SubmitButton pending={pending} disabled={!SUBMISSIONS_OPEN} bn="পাঠান" en="Send" />
      </div>
    </form>
  );
}

/** The feedback form: on its own page about the site as a whole, in the pop-up about where it was opened. */
export default function FeedbackForm({ context }: { context?: FeedbackContext }) {
  return <Repeatable>{(again) => <Form context={context} onAgain={again} />}</Repeatable>;
}
