"use client";

import { useEffect, useRef } from "react";
import AncientGlyph from "@/components/brand/AncientGlyph";
import { BOTTOM, MIDDLE, SIDE, TOP } from "@/components/brand/marks";

const KEY = "pratna-intro";
/** The mark's height in the middle of the screen, in px. */
const SIZE = 168;
/** The middle of 古's box, as a share of the mark's height, where the pull-back starts from. */
const BOX_CENTRE = ((MIDDLE + BOTTOM) / 2 - TOP) / (SIDE * 2);

/**
 * The homepage's opening, once a visit (the head's script decides, marking <html> with data-intro): the screen opens
 * inside 古's box, and pulls back out of it until the whole mark stands in the middle; then the mark flies to its
 * place in the top bar as the page shows under it. A click or a key ends it at once. Without motion
 * (prefers-reduced-motion), it doesn't play. See typography.css, #intro.
 */
export default function IntroReveal() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    const overlay = ref.current;
    if (!root.dataset.intro || !overlay) return;
    try {
      sessionStorage.setItem(KEY, "1");
    } catch {
      // Without storage it plays on every visit to the homepage; harmless.
    }
    const ground = overlay.querySelector<HTMLElement>(".intro-ground")!;
    const flight = overlay.querySelector<HTMLElement>(".intro-flight")!;
    const mark = flight.querySelector<SVGElement>("svg")!;
    const running: Animation[] = [];
    let ended = false;
    const end = () => {
      if (ended) return;
      ended = true;
      running.forEach((animation) => animation.cancel());
      delete root.dataset.intro;
      window.removeEventListener("pointerdown", end);
      window.removeEventListener("keydown", end);
    };
    window.addEventListener("pointerdown", end);
    window.addEventListener("keydown", end);

    // Big enough that the box's inside fills the screen, its walls just past the edges.
    const inner = mark.getBoundingClientRect().width * ((SIDE - 6) / SIDE);
    const scale = (Math.hypot(window.innerWidth, window.innerHeight) * 1.05) / inner;
    mark.style.transformOrigin = `50% ${BOX_CENTRE * 100}%`;
    mark.style.visibility = "visible";

    (async () => {
      try {
        const pull = mark.animate([{ transform: `scale(${scale})` }, { transform: "scale(1)" }], { duration: 1200, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "both" });
        running.push(pull);
        await pull.finished;
        const pause = flight.animate([{ opacity: 1 }, { opacity: 1 }], { duration: 220 });
        running.push(pause);
        await pause.finished;

        // To the top bar's own mark, wherever it is; where there's none to see, the mark simply fades.
        const target = document.querySelector(".brand-default svg")?.getBoundingClientRect();
        const from = flight.getBoundingClientRect();
        const to =
          target && target.width
            ? `translate(${target.left + target.width / 2 - (from.left + from.width / 2)}px, ${target.top + target.height / 2 - (from.top + from.height / 2)}px) scale(${target.height / from.height})`
            : "scale(0.6)";
        const timing = { duration: 700, easing: "cubic-bezier(0.65, 0, 0.35, 1)", fill: "both" as const };
        const fly = flight.animate([{ transform: "none", opacity: 1 }, { transform: to, opacity: target && target.width ? 1 : 0 }], timing);
        const reveal = ground.animate([{ opacity: 1 }, { opacity: 0 }], { ...timing, easing: "cubic-bezier(0.4, 0, 1, 1)" });
        running.push(fly, reveal);
        await Promise.all([fly.finished, reveal.finished]);
      } catch {
        // Cancelled by a click or a key.
      }
      end();
    })();
    return end;
  }, []);

  return (
    <div ref={ref} id="intro" aria-hidden="true" className="fixed inset-0 z-50">
      <div className="intro-ground absolute inset-0 bg-[var(--color-ground)]" />
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="intro-flight">
          <AncientGlyph size={SIZE} className="invisible" />
        </div>
      </div>
    </div>
  );
}
