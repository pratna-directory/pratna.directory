import Link from "next/link";
import AncientGlyph from "@/components/brand/AncientGlyph";
import T from "@/components/i18n/T";

const TEXT = {
  bn: "বাংলা ও বাংলাদেশের ঘটনাপঞ্জি, প্রতিটি ঘটনা তার উৎসসহ। কাজ চলছে; শেষ হলে এই ঠিকানাতেই খুলবে।",
  en: "A record of events in Bengal and Bangladesh, each with its sources. It's still being built, and will open at this address when it's ready.",
};

/**
 * প্রত্নক্রম's notice in the site's colours: 古 upside down, and that it's being built. The homepage's ক্রম tab shows
 * it under the tabs, and /krama under its name and tabs.
 */
export function ConstructionNotice() {
  return (
    <>
      <AncientGlyph size={72} className="rotate-180 text-accent" />
      <h2 className="mt-8 font-bengali text-2xl font-normal leading-snug">
        <T bn="প্রত্নক্রম তৈরি হচ্ছে" en="Pratnakrama is under construction" />
      </h2>
      <p className="mt-3 leading-relaxed text-stone-600 dark:text-stone-400">
        <T {...TEXT} />
      </p>
    </>
  );
}

/**
 * What every /krama address shows while প্রত্নক্রম is closed: the whole screen red (the "construction" special theme
 * in typography.css), the mark 古 upside down, and a line saying it's being built. On /krama itself (`panel`) it's
 * the part under the pillar's name and tabs, as the other pillars' pages have their own there, in the
 * site's colours.
 */
export default function UnderConstruction({ panel }: { panel?: boolean }) {
  if (panel)
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center px-6 pb-16 pt-12 text-center">
        <ConstructionNotice />
      </main>
    );
  return (
    <main data-special="construction" className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-6 py-20 text-center">
      <AncientGlyph size={112} className="rotate-180" />
      <h1 className="mt-12 font-bengali text-3xl font-normal leading-snug">
        <T bn="প্রত্নক্রম তৈরি হচ্ছে" en="Pratnakrama is under construction" />
      </h1>
      <p className="mt-4 text-lg leading-relaxed">
        <T {...TEXT} />
      </p>
      <Link href="/" className="mt-10 inline-flex h-8 items-center underline decoration-1 underline-offset-4">
        <T bn="প্রথম পাতায় ফিরুন" en="Back to the home page" />
      </Link>
    </main>
  );
}
