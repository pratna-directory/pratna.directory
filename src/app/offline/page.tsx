import type { Metadata } from "next";
import { Bilingual } from "@/components/entry/Section";
import PageShell from "@/components/layout/PageShell";
import RetryOnline from "@/components/pwa/RetryOnline";
import SavedPages from "@/components/pwa/SavedPages";

export const metadata: Metadata = { title: "অফলাইন — প্রত্ন", robots: { index: false, follow: false } };

/** What the service worker shows for a page that was never opened on this device, while offline. */
export default function OfflinePage() {
  return (
    <PageShell bn="অফলাইন" en="Offline">
      <Bilingual
        bn="ইন্টারনেট সংযোগ নেই, আর এই পাতাটি আগে খোলা হয়নি বলে এই ডিভাইসে রাখা নেই। সংযোগ ফিরলে আবার চেষ্টা করুন। আগে খোলা ভুক্তিগুলো সংযোগ ছাড়াও পড়া যায়।"
        en="There's no internet connection, and this page hasn't been opened on this device before, so it isn't saved here. Try again once you're back online. Entries you've opened before can be read without a connection."
      />
      <RetryOnline />
      <SavedPages />
    </PageShell>
  );
}
