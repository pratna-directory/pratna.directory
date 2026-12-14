import type { ReactNode } from "react";

/**
 * Renders both language variants; CSS on html[data-lang] shows the right one.
 * Works in server components and cannot flash the wrong language on load.
 */
export function T({ bn, en }: { bn: ReactNode; en: ReactNode }) {
  return (
    <>
      <span className="lang-bn">{bn}</span>
      <span className="lang-en">{en}</span>
    </>
  );
}

export default T;
