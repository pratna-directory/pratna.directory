"use client";

import { Fragment, useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import T from "@/components/i18n/T";
import type { FormError, FormState } from "@/lib/submissions/actions";
import type { FieldError } from "@/lib/submissions/validate";

export const INPUT =
  "w-full border border-stone-300 bg-ground px-3 outline-none transition-colors focus:border-accent aria-[invalid=true]:border-accent dark:border-stone-700";

const FIELD_ERRORS: Record<FieldError, { bn: string; en: string }> = {
  required: { bn: "এই ঘরটি পূরণ করুন।", en: "Fill in this field." },
  too_long: { bn: "লেখাটি অনেক বড়, একটু ছোট করুন।", en: "This is too long. Please shorten it." },
  phone: {
    bn: "সঠিক মোবাইল নম্বর লিখুন, যেমন ০১৭১২৩৪৫৬৭৮। বাংলাদেশের বাইরের নম্বর + দিয়ে শুরু হবে।",
    en: "Enter a valid mobile number, like 01712345678. Numbers outside Bangladesh start with +.",
  },
  email: { bn: "সঠিক ইমেইল ঠিকানা লিখুন।", en: "Enter a valid email address." },
  transaction: {
    bn: "ট্রানজেকশন আইডিটি মিলছে না। বিকাশের মেসেজ থেকে আবার দেখে লিখুন।",
    en: "That doesn't look like a transaction ID. Check it against the message from bKash.",
  },
  transaction_used: {
    bn: "এই ট্রানজেকশন আইডি দিয়ে আগেই একটি অনুরোধ পাঠানো হয়েছে।",
    en: "A request has already been sent with this transaction ID.",
  },
};

const FORM_ERRORS: Record<FormError, { bn: string; en: string }> = {
  rate_limited: {
    bn: "অল্প সময়ে অনেকবার পাঠানো হয়েছে। এক ঘণ্টা পরে আবার চেষ্টা করুন।",
    en: "Too many submissions in a short time. Please try again in an hour.",
  },
  save_failed: {
    bn: "পাঠানো যায়নি। কিছুক্ষণ পরে আবার চেষ্টা করুন।",
    en: "This couldn't be sent. Please try again in a little while.",
  },
  closed: {
    bn: "এই সাইট থেকে এখনো পাঠানো যায় না। কিছুদিনের মধ্যেই চালু হবে।",
    en: "Sending from this site isn't switched on yet. It will be soon.",
  },
  payment_not_set: {
    bn: "পেমেন্টের তথ্য যোগ না হওয়া পর্যন্ত অনুরোধ পাঠানো যাবে না।",
    en: "Requests can't be sent until the payment details are added.",
  },
};

export function Field({
  name,
  label,
  hint,
  optional = false,
  state,
  multiline = false,
  type = "text",
  autoComplete,
  inputMode,
  defaultValue,
}: {
  name: string;
  label: { bn: string; en: string };
  hint?: { bn: ReactNode; en: ReactNode };
  optional?: boolean;
  state: FormState;
  multiline?: boolean;
  type?: string;
  autoComplete?: string;
  inputMode?: "tel" | "email" | "text";
  defaultValue?: string;
}) {
  // Generated, since the entry pop-up holds two forms that both have a name and an email.
  const id = useId();
  const error = state.fieldErrors[name];
  const describedBy = [error ? `${id}-error` : "", hint ? `${id}-hint` : ""].filter(Boolean).join(" ") || undefined;
  const shared = {
    id,
    name,
    required: !optional,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy,
    defaultValue: state.values[name] ?? defaultValue ?? "",
  };

  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm">
        <T bn={label.bn} en={label.en} />
        {optional && (
          <span className="ml-1.5 text-xs text-muted">
            <T bn="ঐচ্ছিক" en="optional" />
          </span>
        )}
      </label>
      {multiline ? (
        <textarea {...shared} rows={5} className={`${INPUT} block py-2`} />
      ) : (
        <input {...shared} type={type} autoComplete={autoComplete} inputMode={inputMode} className={`${INPUT} h-10`} />
      )}
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-xs text-muted">
          <T bn={hint.bn} en={hint.en} />
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm text-accent">
          <T bn={FIELD_ERRORS[error].bn} en={FIELD_ERRORS[error].en} />
        </p>
      )}
    </div>
  );
}

/** Off-screen rather than display:none, since some bots skip fields that are hidden outright. */
export function BotTrap() {
  return (
    <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
      <label>
        Website
        <input type="text" name="website" tabIndex={-1} autoComplete="off" />
      </label>
    </div>
  );
}

export function SubmitButton({
  pending,
  disabled = false,
  bn,
  en,
}: {
  pending: boolean;
  disabled?: boolean;
  bn: string;
  en: string;
}) {
  return (
    <button
      type="submit"
      disabled={pending || disabled}
      className="inline-flex h-10 items-center bg-accent px-5 text-ground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {pending ? <T bn="পাঠানো হচ্ছে…" en="Sending…" /> : <T bn={bn} en={en} />}
    </button>
  );
}

export function FormErrorNotice({ error }: { error?: FormError }) {
  if (!error) return null;
  return (
    <p role="alert" className="text-sm text-accent">
      <T bn={FORM_ERRORS[error].bn} en={FORM_ERRORS[error].en} />
    </p>
  );
}

/** A failed submit returns the reader to the first field that needs fixing. */
export function useFocusFirstError(state: FormState): RefObject<HTMLFormElement | null> {
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [state]);
  return formRef;
}

/** Starts a form over, so a sent message doesn't block the next one. */
export function Repeatable({ children }: { children: (again: () => void) => ReactNode }) {
  const [round, setRound] = useState(0);
  return <Fragment key={round}>{children(() => setRound((value) => value + 1))}</Fragment>;
}

export function AgainButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-2 inline-flex h-9 items-center text-sm underline decoration-1 underline-offset-4 hover:text-accent"
    >
      <T bn="আরেকটি পাঠান" en="Send another" />
    </button>
  );
}

/** Moves focus to the confirmation, since the form it replaces had focus. */
export function SavedNotice({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div ref={ref} tabIndex={-1} role="status" className="border-l-2 border-accent pl-4 focus-visible:outline-none">
      {children}
    </div>
  );
}
