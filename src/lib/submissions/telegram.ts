import { PILLARS, SITE_URL } from "../site.ts";
import type { EntryRequest, Feedback } from "./validate";

/**
 * Alerts for new submissions, sent by a Telegram bot to the editors' chat. The submission is saved
 * first, so a message that fails to send loses nothing: it's still in storage.
 */

export interface TelegramSettings {
  token: string;
  chatId: string;
}

type Env = Record<string, string | undefined>;

/** The bot's token from @BotFather and the chat it writes to. Null unless both are set. */
export function telegramSettings(env: Env = process.env): TelegramSettings | null {
  const token = env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = env.TELEGRAM_CHAT_ID?.trim();
  return token && chatId ? { token, chatId } : null;
}

const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Telegram refuses messages over 4096 characters, so long text is cut with a note. */
function clip(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max)}… (cut: ${text.length} characters in all, the rest is in storage)`;
}

const line = (label: string, value: string, code = false) =>
  value ? `${label}: ${code ? `<code>${escape(value)}</code>` : escape(value)}` : "";

export function requestMessage(reference: string, request: EntryRequest): string {
  return [
    `<b>New entry request</b> · <code>${reference}</code>`,
    line("Name requested", request.requested_name),
    line("From", request.name),
    line("Phone", request.phone, true),
    line("Email", request.email),
    line("bKash transaction ID", request.transaction_id, true),
    request.notes && `\n${escape(clip(request.notes, 1500))}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function feedbackMessage(reference: string, feedback: Feedback): string {
  const entry = feedback.entry
    ? SITE_URL
      ? `Entry: <a href="${SITE_URL}/entry/${feedback.entry}">${escape(feedback.entry)}</a>`
      : line("Entry", feedback.entry)
    : "";
  const page = feedback.page
    ? SITE_URL
      ? `Page: <a href="${escape(SITE_URL + feedback.page)}">${escape(feedback.page)}</a>`
      : line("Page", feedback.page)
    : "";
  return [
    `<b>${feedback.kind === "question" ? "Question" : "Feedback"}</b> · <code>${reference}</code>`,
    line("About", feedback.pillar ? `${PILLARS[feedback.pillar].bn} (${PILLARS[feedback.pillar].en})` : "Pratna as a whole"),
    entry,
    page,
    line("From", [feedback.name, feedback.email].filter(Boolean).join(" · ")),
    `\n${escape(clip(feedback.message, 3000))}`,
  ]
    .filter(Boolean)
    .join("\n");
}

/** Sends a message, and says whether Telegram took it. Never throws. */
export async function sendTelegram(
  text: string,
  settings: TelegramSettings | null = telegramSettings(),
  fetcher: typeof fetch = fetch
): Promise<boolean> {
  if (!settings) return false;
  try {
    const response = await fetcher(`https://api.telegram.org/bot${settings.token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: settings.chatId, text, parse_mode: "HTML", link_preview_options: { is_disabled: true } }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      // Telegram's own description, such as "chat not found". It never repeats the message.
      const body = (await response.json().catch(() => null)) as { description?: string } | null;
      console.error(`Telegram alert not sent: HTTP ${response.status}${body?.description ? `, ${body.description}` : ""}`);
    }
    return response.ok;
  } catch {
    console.error("Telegram alert not sent: no answer");
    return false;
  }
}
