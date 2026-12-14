"use client";

import { useActionState } from "react";
import T from "@/components/i18n/T";
import { submitRequest, type FormState } from "@/lib/submissions/actions";
import { REQUESTS_OPEN, SUBMISSIONS_OPEN } from "@/lib/site";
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

const LEGEND = "mb-3 font-bengali text-xl font-normal";

function Form({ requestedName, onAgain }: { requestedName?: string; onAgain: () => void }) {
  const [state, action, pending] = useActionState(submitRequest, INITIAL);
  const formRef = useFocusFirstError(state);

  if (state.status === "saved") {
    return (
      <SavedNotice>
        <p className="font-bengali text-xl">
          <T bn="অনুরোধটি পেয়েছি।" en="Request received." />
        </p>
        <p className="mt-2">
          <T bn="আপনার রেফারেন্স:" en="Your reference:" /> <span className="tracking-wider">{state.reference}</span>
        </p>
        <p className="mt-2 text-sm text-muted">
          <T
            bn="রেফারেন্সটি রেখে দিন, কারণ আলাদা কোনো নিশ্চিতকরণ ইমেইল যাবে না। পেমেন্ট মিলিয়ে দেখে আপনার ইমেইলে জানানো হবে।"
            en="Keep this reference, as no confirmation email is sent. We'll check the payment and reply to your email."
          />
        </p>
        <AgainButton onClick={onAgain} />
      </SavedNotice>
    );
  }

  return (
    <form ref={formRef} action={action} className="relative space-y-8">
      <BotTrap />

      <fieldset className="space-y-4">
        <legend className={LEGEND}>
          <T bn="যে নামটি চান" en="The name you want" />
        </legend>
        <Field
          name="requested_name"
          label={{ bn: "নাম", en: "Name to add" }}
          state={state}
          defaultValue={requestedName}
        />
        <Field
          name="notes"
          label={{ bn: "নামটি সম্পর্কে যা জানেন", en: "What you know about the name" }}
          hint={{
            bn: "যেমন, কোন অঞ্চলে বা পরিবারে নামটি প্রচলিত, অথবা বানানের অন্য রূপ।",
            en: "For example, where or in which family it's used, or other spellings.",
          }}
          optional
          multiline
          state={state}
        />
      </fieldset>

      <fieldset className="space-y-4">
        <legend className={LEGEND}>
          <T bn="আপনার তথ্য" en="Your details" />
        </legend>
        <Field name="name" label={{ bn: "আপনার নাম", en: "Your name" }} autoComplete="name" state={state} />
        <Field
          name="phone"
          label={{ bn: "মোবাইল নম্বর", en: "Mobile number" }}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          state={state}
        />
        <Field
          name="email"
          label={{ bn: "ইমেইল", en: "Email" }}
          type="email"
          inputMode="email"
          autoComplete="email"
          state={state}
        />
      </fieldset>

      <fieldset className="space-y-4">
        <legend className={LEGEND}>
          <T bn="পেমেন্ট" en="Payment" />
        </legend>
        <Field
          name="transaction_id"
          label={{ bn: "বিকাশ ট্রানজেকশন আইডি", en: "bKash transaction ID" }}
          hint={{
            bn: "টাকা পাঠানোর পর বিকাশের মেসেজে TrxID হিসেবে পাবেন।",
            en: "After you pay, it's in bKash's message, marked TrxID.",
          }}
          autoComplete="off"
          state={state}
        />
      </fieldset>

      <div className="space-y-3">
        <FormErrorNotice error={state.formError ?? (SUBMISSIONS_OPEN ? undefined : "closed")} />
        <SubmitButton pending={pending} disabled={!REQUESTS_OPEN} bn="অনুরোধ পাঠান" en="Send request" />
      </div>
    </form>
  );
}

export default function RequestForm({ requestedName }: { requestedName?: string }) {
  return <Repeatable>{(again) => <Form requestedName={requestedName} onAgain={again} />}</Repeatable>;
}
