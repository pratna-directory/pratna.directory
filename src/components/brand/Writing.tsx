import type { ReactNode } from "react";
import AncientGlyph from "./AncientGlyph";

/**
 * Anything still on its way (a page, a search, a list): the 古 writing itself, as on the loading screen. The
 * children say what's coming, for screen readers only. `inline` sets it small within a line, as in a dropdown;
 * `searching`, for a search under way, has the 古 turn into a magnifying glass and look about instead.
 */
export default function Writing({ children, size, inline = false, searching = false }: { children: ReactNode; size?: number; inline?: boolean; searching?: boolean }) {
  return (
    <span role="status" className={inline ? "inline-flex align-middle" : "flex justify-center py-8"}>
      <AncientGlyph state={searching ? "searching" : "writing"} size={size ?? (inline ? 20 : 48)} />
      <span className="sr-only">{children}</span>
    </span>
  );
}
