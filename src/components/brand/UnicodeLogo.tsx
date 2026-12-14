/**
 * The Unicode logo's "UNi" mark alone (from Wikimedia Commons, "New Unicode logo.svg"), without its box and
 * wordmark, for the top bar's link to the Unicode section. It takes the text colour, as the bar's other buttons
 * do, so it follows the theme and the special themes. The logo is the Unicode Consortium's mark; see its usage
 * guidelines before using it anywhere but as this link.
 */
export default function UnicodeLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="150 255 910 685" aria-hidden="true" fill="currentColor" className={className}>
      <path d="m1050 325a70 70 0 1 0 0 20m-20 113h-91c-6 0-9 3-9 8l3 308h-1l-249-465c-3-6-5-6-11-7h-134c-5 0-7 3-7 7v376c-1 97-44 150-133 150-89-1-133-55-133-150v-375c0-5-3-8-8-8h-99c-6 0-8 3-8 9v377c-3 172 100 247 248 248 148 2 248-81 248-248v-240l250 472c2 5 7 7 12 7h121c6 0 10-3 10-9v-451c0-6-3-9-9-9" />
    </svg>
  );
}
