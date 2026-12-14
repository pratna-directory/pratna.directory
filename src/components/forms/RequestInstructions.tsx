import Link from "next/link";
import T from "@/components/i18n/T";
import { toBnDigits } from "@/lib/format";
import { BKASH_NUMBER, REQUEST_FEE_TAKA, REQUESTS_OPEN } from "@/lib/site";

const INDEX_LINK = "underline decoration-1 underline-offset-2 hover:text-accent";

/** How to pay, shown above the request form on its page and in the entry pop-up. */
export default function RequestInstructions() {
  return (
    <>
      <ol className="mb-3 list-decimal space-y-1.5 pl-5 marker:text-muted">
        <li>
          <T
            bn={
              <>
                আগে{" "}
                <Link href="/kosha" className={INDEX_LINK}>
                  সূচি
                </Link>{" "}
                দেখে নিন, নামটি হয়তো আগে থেকেই আছে।
              </>
            }
            en={
              <>
                Check the{" "}
                <Link href="/kosha" className={INDEX_LINK}>
                  Index
                </Link>{" "}
                first, as the name may already be there.
              </>
            }
          />
        </li>
        {REQUESTS_OPEN ? (
          <li>
            <T
              bn={
                <>
                  বিকাশে <span className="text-accent">{BKASH_NUMBER}</span> নম্বরে{" "}
                  <span className="text-accent">৳{toBnDigits(REQUEST_FEE_TAKA)}</span> পাঠান।
                </>
              }
              en={
                <>
                  Send <span className="text-accent">৳{REQUEST_FEE_TAKA}</span> by bKash to{" "}
                  <span className="text-accent">{BKASH_NUMBER}</span>.
                </>
              }
            />
          </li>
        ) : (
          <li className="text-accent">
            <T
              bn="পেমেন্টের নম্বর ও ফি এখনো যোগ করা হয়নি, তাই আপাতত অনুরোধ পাঠানো যাবে না।"
              en="The bKash number and fee haven't been added yet, so requests can't be sent for now."
            />
          </li>
        )}
        <li>
          <T
            bn="বিকাশের মেসেজ থেকে ট্রানজেকশন আইডি নিয়ে নিচের ফর্মটি পূরণ করুন।"
            en="Fill in the form below with the transaction ID from bKash's message."
          />
        </li>
      </ol>
      <p className="mb-8 text-sm text-muted">
        <T
          bn="আমরা কখনো আপনার বিকাশ পিন বা ওটিপি চাইব না। আপনার নম্বর, ইমেইল ও ট্রানজেকশন আইডি শুধু এই অনুরোধের কাজে ব্যবহার হবে, প্রকাশ করা হবে না। এগুলো আমাদের ডেটাবেসে রাখা হয়, এবং একটি ব্যক্তিগত টেলিগ্রাম চ্যাটে সম্পাদকদের কাছে পাঠানো হয়।"
          en="We will never ask for your bKash PIN or OTP. Your number, email and transaction ID are used only for this request and are never published. They're kept in our database, and sent to the editors in a private Telegram chat."
        />
      </p>
    </>
  );
}
