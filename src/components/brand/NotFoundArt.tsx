"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { pickRoundRemembered } from "@/lib/random/fresh";
import styles from "./NotFoundArt.module.css";

const ROUND_KEY = "pratnakosha-not-found-art-round";
const ARTS = ["hattima", "duck", "lilith"] as const;
type Art = (typeof ARTS)[number];

/** A drawing (public/brand/…) as a mask, so it takes the text's colour in either theme. */
const masked = (url: string): CSSProperties => ({ maskImage: `url(${url})`, WebkitMaskImage: `url(${url})` });
const singleMask = (url: string): CSSProperties => ({
  ...masked(url),
  maskSize: "contain",
  WebkitMaskSize: "contain",
  maskRepeat: "no-repeat",
  WebkitMaskRepeat: "no-repeat",
});

/**
 * The 404 page's picture: হট্টিমা টিম্ টিম্, a duck on the water, or Lilith, each in turn in a random order, so a
 * device sees all three before any comes again
 * (src/lib/random/fresh.ts; picking only against the last one let two of them take turns for a while). Chosen after
 * the page loads, so the server and the browser agree on the first paint.
 */
export default function NotFoundArt() {
  const [art, setArt] = useState<Art | null>(null);
  // Chosen once per visit, even when React runs the effect twice, as it does in development.
  const chosen = useRef<Art | null>(null);
  useEffect(() => {
    chosen.current ??= pickRoundRemembered(ROUND_KEY, ARTS);
    setArt(chosen.current);
  }, []);

  const colour = "text-stone-800 dark:text-stone-200";
  if (art === "duck")
    return (
      // A pen drawing of a duck on the water (public/brand/duck), in layers: the bird bobs while the three strokes
      // of water drift sideways. Its greys are kept as degrees of opacity.
      <div role="img" aria-label="জলে ভাসা একটা হাঁস" className={`mx-auto mb-8 w-full max-w-[24rem] ${colour} ${styles.duck}`}>
        <div className={`${styles.layer} ${styles.waveLeft}`} style={masked("/brand/duck/wave-left.svg")} />
        <div className={`${styles.layer} ${styles.waveMiddle}`} style={masked("/brand/duck/wave-middle.svg")} />
        <div className={`${styles.layer} ${styles.waveRight}`} style={masked("/brand/duck/wave-right.svg")} />
        <div className={`${styles.layer} ${styles.bird}`} style={masked("/brand/duck/bird.svg")} />
      </div>
    );
  if (art === "hattima")
    return (
      // হট্টিমা টিম্ টিম্, the nursery rhyme's creatures, traced from an old printed page into one-colour outlines.
      <div
        role="img"
        aria-label="হট্টিমা টিম্ টিম্: দুই শিংওয়ালা অদ্ভুত পাখি, মাঠে ডিম পেড়েছে"
        className={`mx-auto mb-8 aspect-[895/1275] w-full max-w-[20rem] bg-current ${colour}`}
        style={singleMask("/brand/hattima-tim-tim.svg")}
      />
    );
  if (art === "lilith")
    return (
      // Hand-drawn ink drawing of Lilith holding a forked staff (public/brand/lilith.svg), single-colour mask.
      <div
        role="img"
        aria-label="লিলিথ: লাঠি হাতে রেখাচিত্রের একটা চরিত্র"
        className={`mx-auto mb-8 aspect-[792/1024] w-full max-w-[19rem] bg-current ${colour}`}
        style={singleMask("/brand/lilith.svg")}
      />
    );
  // A space for it until it's chosen.
  return <div aria-hidden className="mx-auto mb-8 h-[14rem] w-full max-w-[20rem]" />;
}
