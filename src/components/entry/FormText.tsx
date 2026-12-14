import type { TransmissionNode } from "@/types/pratnakosha";
import ScriptText, { type ScriptTextProps } from "@/components/typography/ScriptText";
import { isRTL } from "@/lib/scripts/registry";
import { rootLetters } from "@/lib/data/roots";

type Form = Pick<TransmissionNode, "form" | "lang_iso" | "script_iso" | "root">;

/**
 * A stage's form in its own script. A root stands out in a box: a Semitic root written as separate
 * letters, such as س-م-ر or *ś-r-r, gets a box for each letter instead of hyphens; any other root,
 * such as Sanskrit √gam, one box round the whole.
 */
export default function FormText({
  node,
  size,
  className = "",
  mdc,
}: {
  node: Form;
  size: ScriptTextProps["size"];
  className?: string;
  mdc?: string;
}) {
  const plain = (extra = "") => (
    <ScriptText text={node.form} lang={node.lang_iso} script={node.script_iso} size={size} mdc={mdc} className={`${extra} ${className}`.trim()} />
  );
  if (!node.root) return plain();
  const split = rootLetters(node.form);
  if (!split) return plain("root-form");

  return (
    <span
      dir={isRTL(node.script_iso, node.lang_iso) ? "rtl" : "ltr"}
      title={node.form}
      className={`inline-flex items-baseline gap-1 ${className}`}
    >
      {split.prefix && <span className="text-muted">{split.prefix}</span>}
      {/* The letters alone in their own row, so the cells sit flush against each other. */}
      <span className="inline-flex items-stretch">
        {split.letters.map((letter, index) => (
          <ScriptText key={index} text={letter} lang={node.lang_iso} script={node.script_iso} size={size} className="root-form root-letter" />
        ))}
      </span>
    </span>
  );
}
