import T from "@/components/i18n/T";

/**
 * The খিল label on a khila's sections and chapters. Bengali letters sit high in their line, with room kept below for
 * marks under the letter, so the box takes more padding above than below to look centred (.khila-tag in
 * typography.css, measured from the glyphs' own bounds); English needs less.
 */
export default function KhilaTag({ className = "" }: { className?: string }) {
  return (
    <span className={`khila-tag inline-block border border-accent px-1.5 font-bengali text-xs font-normal leading-none text-accent ${className}`}>
      <T bn="খিল" en="Khila" />
    </span>
  );
}
