"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { getAllEntries } from "@/lib/data/loader";
import { REQUESTS_OPEN, SUBMISSIONS_OPEN } from "@/lib/site";
import { allowSubmissionShared } from "./rateLimit";
import { saveFeedback, saveRequest } from "./store";
import { feedbackMessage, requestMessage, sendTelegram } from "./telegram";
import { validateFeedback, validateRequest, type FieldErrors, type Fields } from "./validate";

export type FormError = "rate_limited" | "save_failed" | "payment_not_set" | "closed";

export interface FormState {
  status: "idle" | "error" | "saved";
  reference?: string;
  values: Fields;
  fieldErrors: FieldErrors;
  formError?: FormError;
}

function readFields(form: FormData, names: string[]): Fields {
  const fields: Fields = {};
  for (const name of names) {
    const value = form.get(name);
    fields[name] = typeof value === "string" ? value : "";
  }
  return fields;
}

/** Only a bot fills the hidden field. It gets a normal reply and nothing is saved. */
const isBot = (form: FormData) => Boolean(form.get("website"));

async function isRateLimited(): Promise<boolean> {
  const list = await headers();
  const address = list.get("x-forwarded-for")?.split(",")[0]?.trim() || list.get("x-real-ip");
  // Without an address everyone would share one limit, which would turn real people away.
  return address ? !(await allowSubmissionShared(address)) : false;
}

export async function submitRequest(_previous: FormState, form: FormData): Promise<FormState> {
  const values = readFields(form, ["requested_name", "notes", "name", "phone", "email", "transaction_id"]);
  const failed = (formError: FormError): FormState => ({ status: "error", values, fieldErrors: {}, formError });

  if (isBot(form)) return { status: "saved", reference: "00000000", values, fieldErrors: {} };
  if (!SUBMISSIONS_OPEN) return failed("closed");
  if (!REQUESTS_OPEN) return failed("payment_not_set");

  const result = validateRequest(values);
  if (!result.ok) return { status: "error", values, fieldErrors: result.errors };
  if (await isRateLimited()) return failed("rate_limited");

  try {
    const reference = await saveRequest(result.data);
    if (!reference) {
      return { status: "error", values, fieldErrors: { transaction_id: "transaction_used" } };
    }
    // Sent after the reply, so the person isn't kept waiting on Telegram.
    after(() => sendTelegram(requestMessage(reference, result.data)));
    return { status: "saved", reference, values, fieldErrors: {} };
  } catch (error) {
    // Never the record itself: it holds personal details that don't belong in server logs.
    console.error("Could not save a request:", (error as NodeJS.ErrnoException).code, (error as Error).message);
    return failed("save_failed");
  }
}

export async function submitFeedback(_previous: FormState, form: FormData): Promise<FormState> {
  const values = readFields(form, ["kind", "pillar", "entry", "page", "message", "name", "email"]);
  const failed = (formError: FormError): FormState => ({ status: "error", values, fieldErrors: {}, formError });

  if (isBot(form)) return { status: "saved", values, fieldErrors: {} };
  if (!SUBMISSIONS_OPEN) return failed("closed");

  const known = getAllEntries().map((entry) => entry.slug);
  const result = validateFeedback(values, known);
  if (!result.ok) return { status: "error", values, fieldErrors: result.errors };
  if (await isRateLimited()) return failed("rate_limited");

  try {
    const reference = await saveFeedback(result.data);
    after(() => sendTelegram(feedbackMessage(reference, result.data)));
    return { status: "saved", reference, values, fieldErrors: {} };
  } catch (error) {
    console.error("Could not save feedback:", (error as NodeJS.ErrnoException).code, (error as Error).message);
    return failed("save_failed");
  }
}
