/**
 * Moving between the faces' pages (the homepage, প্রত্নকোষ's index, প্রত্নশাস্ত্র's library) with the browser's
 * View Transitions: the homepage's name and search, which every one of them shows, glide between the middle of
 * the homepage and the top of the others, and the index or library slides up from below (src/styles/globals.css,
 * `face-hero` and `face-panel`). The new page is in place when its address is: FaceTransitions settles the
 * transition then. Browsers without View Transitions, and people who ask for less motion, simply go there.
 * Client only.
 */
let pending: (() => void) | null = null;

type TransitionDocument = Document & { startViewTransition?: (update: () => Promise<void>) => unknown };

/**
 * `prefetch`, when given, starts loading the page at once, before the browser takes its picture of the page as it
 * is, so the two overlap rather than the load waiting for the picture.
 */
export function navigateWithTransition(navigate: () => void, prefetch?: () => void) {
  prefetch?.();
  const doc = document as TransitionDocument;
  if (!doc.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    navigate();
    return;
  }
  doc.startViewTransition(
    () =>
      new Promise<void>((resolve) => {
        const done = () => {
          if (pending === done) pending = null;
          resolve();
        };
        pending = done;
        navigate();
        // A navigation that doesn't change the address, or a slow one, mustn't hold the page still.
        setTimeout(done, 1500);
      })
  );
}

/** The new page has rendered: let the transition draw it. */
export function settleTransition() {
  pending?.();
}
