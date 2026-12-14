"use client";

import { useEffect, type ComponentProps } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { navigateWithTransition, settleTransition } from "@/lib/faceTransition";

/**
 * A link that moves with a view transition (src/lib/faceTransition.ts), for the links between the faces' pages.
 * Opening in a new tab or window works as with any link.
 */
export default function TransitionLink({ href, onClick, ...rest }: ComponentProps<typeof Link>) {
  const router = useRouter();
  const target = String(href);
  // Loaded ahead, as soon as the link is on the page, and again when it's pointed at or touched, so the move
  // doesn't wait on the network (a link's own prefetch waits until it's in view, and some browsers skip it).
  const prefetch = () => router.prefetch(target);
  useEffect(() => {
    const idle = (callback: () => void) => (typeof window.requestIdleCallback === "function" ? window.requestIdleCallback(callback) : setTimeout(callback, 200));
    idle(() => router.prefetch(target));
  }, [router, target]);
  return (
    <Link
      href={href}
      {...rest}
      onPointerEnter={prefetch}
      onTouchStart={prefetch}
      onFocus={prefetch}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        navigateWithTransition(() => router.push(target), prefetch);
      }}
    />
  );
}

/** In the layout: settles a transition once the page it leads to has rendered. */
export function FaceTransitions() {
  const pathname = usePathname();
  useEffect(() => {
    requestAnimationFrame(() => settleTransition());
  }, [pathname]);
  return null;
}
