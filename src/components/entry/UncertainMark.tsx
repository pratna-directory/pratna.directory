import T from "@/components/i18n/T";

/** A ? in a diamond: this step of a word's descent is a guess, and there may be others in between. */
export default function UncertainMark({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex h-4 w-4 shrink-0 rotate-45 items-center justify-center border border-accent bg-ground ${className}`}
    >
      <span aria-hidden="true" className="-rotate-45 text-xs leading-none text-accent">
        ?
      </span>
      <span className="sr-only">
        <T bn="এই ধাপটি অনিশ্চিত" en="This step is uncertain" />
      </span>
    </span>
  );
}
