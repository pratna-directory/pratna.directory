/**
 * The site's address once it has a domain, such as "https://pratnakosha.org", with no slash at the
 * end. Until it's set there's no sitemap, and pages don't tell search engines their own address.
 */
export const SITE_URL: string = "https://pratna.vercel.app";

/** The umbrella's name. Each pillar is প্রত্ন and a word: শাস্ত্র, কোষ, ক্রম, লিপি (docs/pratna-pillars-plan.md). */
export const SITE_NAME = "প্রত্ন";

/**
 * The project's two faces: প্রত্নশাস্ত্র, the old texts, and প্রত্নকোষ, the dictionary of names. The top bar
 * shows the name of the face a page belongs to, beside the same mark. `index` is the face's own page, its index
 * of names (with its search's results) or its library, which shows the homepage's name and search at its top.
 */
export const FACES = {
  shastra: { bn: "প্রত্নশাস্ত্র", en: "Pratnaśāstra", short: { bn: "শাস্ত্র", en: "Śāstra" }, home: "/shastra", index: "/shastra" },
  kosha: { bn: "প্রত্নকোষ", en: "Pratnakoṣa", short: { bn: "কোষ", en: "Koṣa" }, home: "/kosha", index: "/kosha" },
} as const;
export type Face = keyof typeof FACES;

/** Whether a page belongs to প্রত্নশাস্ত্র. */
export const faceOf = (pathname: string): Face => (pathname === "/shastra" || pathname.startsWith("/shastra/") ? "shastra" : "kosha");

/**
 * প্রত্নক্রম, the chronology of Bengal, folded in from a site of its own. Not a face beside the other two yet (see
 * docs/pratna-pillars-plan.md): the top bar names it on its own pages, and the footer links to it.
 */
export const KRAMA = { bn: "প্রত্নক্রম", en: "Pratnakrama", home: "/krama" } as const;
export const inKrama = (pathname: string): boolean => pathname === KRAMA.home || pathname.startsWith(`${KRAMA.home}/`);

/**
 * Whether প্রত্নক্রম's pages are open to everyone. Closed, its name still shows, but every /krama address shows the
 * under-construction page (src/app/krama/layout.tsx), except to someone signed in to the admin page.
 */
export const KRAMA_OPEN = false;

/**
 * The four pillars, in their order (প্রত্নশাস্ত্র first), as the homepage shows them: its tabs and its row of the day. `home` is where each one's door leads;
 * প্রত্নলিপি's (/lipi) lists its tools, the Unicode section's pages. `open` is false for a pillar still being built,
 * which the homepage marks.
 */
export type Pillar = "shastra" | "kosha" | "krama" | "lipi";
export const PILLARS: Record<
  Pillar,
  { bn: string; en: string; short: { bn: string; en: string }; home: string; open: boolean; unit: { bn: string; en: string }; about: { bn: string; en: string } }
> = {
  shastra: {
    ...FACES.shastra,
    open: true,
    unit: { bn: "গ্রন্থ", en: "Texts" },
    about: { bn: "পুরোনো গ্রন্থ, মূল ভাষায় আর অনুবাদে, পাশাপাশি পড়ার জন্য।", en: "Old texts in their own languages and in translation, read side by side." },
  },
  kosha: {
    ...FACES.kosha,
    open: true,
    unit: { bn: "নাম", en: "Names" },
    about: { bn: "বাংলা ও দক্ষিণ এশীয় নামের অর্থ, উৎস আর ইতিহাস।", en: "What Bengali and South Asian names mean, where they come from, and their history." },
  },
  krama: {
    bn: KRAMA.bn,
    en: KRAMA.en,
    short: { bn: "ক্রম", en: "Krama" },
    home: KRAMA.home,
    open: KRAMA_OPEN,
    unit: { bn: "ঘটনা", en: "Events" },
    about: { bn: "বাংলা ও বাংলাদেশের ইতিহাসের ঘটনা, প্রতিটি তার উৎসসহ।", en: "Events in the history of Bengal and Bangladesh, each with its sources." },
  },
  lipi: {
    bn: "প্রত্নলিপি",
    en: "Pratnalipi",
    short: { bn: "লিপি", en: "Lipi" },
    home: "/lipi",
    open: false,
    unit: { bn: "লিপি", en: "Scripts" },
    about: { bn: "লিপি আর অক্ষর: ইউনিকোডের প্রতিটি অক্ষর, হান অক্ষর, কীলকলিপি।", en: "Scripts and characters: every character in Unicode, Han characters, cuneiform." },
  },
};

/**
 * The pillar a page is in, by its address, or null for a page of প্রত্ন as a whole (the homepage, the feedback page,
 * the methodology). প্রত্নকোষ's are its index, entries and the reference pages that serve them.
 */
export function pillarOf(pathname: string): Pillar | null {
  const under = (prefix: string) => pathname === prefix || pathname.startsWith(`${prefix}/`);
  if (under("/shastra")) return "shastra";
  if (under("/krama")) return "krama";
  if (under("/lipi") || under("/unicode")) return "lipi";
  if (["/kosha", "/entry", "/guide", "/pronunciation", "/abbreviations", "/languages", "/methodology", "/revisions", "/request"].some(under)) return "kosha";
  return null;
}

/**
 * Whether প্রত্নশাস্ত্র is offered beside প্রত্নকোষ: the homepage's switch between the two and the top bar's
 * search modes. Off, it's reachable only by its address, and the top bar offers its search only on its pages.
 * Search engines are kept off its pages either way until their robots settings change.
 */
export const SHASTRA_LISTED = true;

/**
 * Whether প্রত্নকোষ's lists of entries show each name's short meaning under it: /kosha's index and results, and the
 * names in the homepage's search. Off, a list shows the names alone, so the meaning is read on the entry's page.
 */
export const KOSHA_LIST_MEANINGS = false;

/** What search results and link previews say about the site as a whole. */
export const SITE_DESCRIPTION =
  "প্রত্ন: প্রাচীন গ্রন্থের পাঠাগার প্রত্নশাস্ত্র আর নামের অভিধান প্রত্নকোষ। আসছে ঘটনাপঞ্জি প্রত্নক্রম আর লিপির সংকলন প্রত্নলিপি। " +
  "Pratna: Pratnaśāstra, a library of old texts, and Pratnakoṣa, a dictionary of names, with Pratnakrama, a record of events, and Pratnalipi, on scripts, to come.";

/** What প্রত্নকোষ's own pages (its index, its entries) say about it. */
export const KOSHA_DESCRIPTION =
  "বাংলা ও দক্ষিণ এশীয় ব্যক্তিনামের ব্যুৎপত্তি অভিধান: প্রতিটি নামের অর্থ, উৎস ও ইতিহাস। " +
  "An etymological dictionary of Bengali and South Asian personal names: the meaning, origin and history of each name.";

/** Leave empty until the repository is published; the footer then shows plain text. */
export const GITHUB_URL = "";

export const LICENSE_URL = "https://creativecommons.org/licenses/by-nc-sa/4.0/";

/**
 * Where requesters pay. The request form won't send until both are set,
 * since nobody could pay and a transaction ID would mean nothing.
 */
export const BKASH_NUMBER = "";
export const REQUEST_FEE_TAKA = 500;
/**
 * Whether this deployment can keep what the forms send. On Vercel, which keeps no files, it can
 * only once Redis is set up; until then the forms show as closed instead of failing after someone
 * has typed a message. See next.config.ts and src/lib/submissions/store.ts.
 */
export const SUBMISSIONS_OPEN = process.env.SUBMISSIONS_CLOSED !== "1";
export const REQUESTS_OPEN = SUBMISSIONS_OPEN && Boolean(BKASH_NUMBER) && REQUEST_FEE_TAKA > 0;
