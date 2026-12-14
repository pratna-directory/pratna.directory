import NavLink from "@/components/layout/NavLink";

const TAB = "inline-flex h-9 items-center focus-visible:-outline-offset-2";

/** Feedback, about any of প্রত্ন, and প্রত্নকোষ's requests for a name share a button in the topbar, so each page links to the other. */
export default function FormSwitch() {
  return (
    <nav className="mb-6 flex gap-4 border-b border-stone-200 text-sm text-stone-600 dark:border-stone-800 dark:text-stone-400">
      <NavLink href="/feedback" bn="মতামত" en="Feedback" className={TAB} />
      <NavLink href="/request" bn="প্রত্নকোষে নতুন নামের অনুরোধ" en="Request a name for Pratnakoṣa" className={TAB} />
    </nav>
  );
}
