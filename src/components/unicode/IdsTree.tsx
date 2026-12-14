"use client";

import T from "@/components/i18n/T";
import { useLang } from "@/components/i18n/LanguageProvider";
import { IDS_OPERATORS, parseIds, tokenizeIds, type IdsNode } from "@/lib/unicode/cjk";
import { formatCodePoint } from "@/lib/unicode/codepoint";
import { UL } from "@/lib/unicode/labels";

const CHIP =
  "inline-flex h-8 min-w-[2rem] items-center justify-center border border-stone-300 px-1 text-lg leading-none hover:border-accent hover:text-accent dark:border-stone-700";

function Part({ node, onGo }: { node: IdsNode; onGo: (cp: number) => void }) {
  const { lang } = useLang();
  if (node.kind === "char") {
    const cp = node.char.codePointAt(0)!;
    return (
      <button type="button" className={CHIP} title={formatCodePoint(cp)} onClick={() => onGo(cp)}>
        {node.char}
      </button>
    );
  }
  if (node.kind === "unencoded") {
    return (
      <span
        className="inline-flex h-8 items-center border border-dashed border-stone-300 px-1.5 font-mono text-xs text-muted dark:border-stone-700"
        title={lang === "bn" ? UL.learner.unencoded.bn : UL.learner.unencoded.en}
      >
        {node.label}
      </span>
    );
  }
  const operator = IDS_OPERATORS[node.op];
  return (
    <div>
      <div className="flex items-baseline gap-2">
        <span className="text-lg leading-none text-muted">{node.op}</span>
        <span className="text-xs text-muted">
          <T bn={operator.bn} en={operator.en} />
        </span>
      </div>
      <div className="mt-1 flex flex-wrap items-start gap-1.5 border-l border-stone-300 pl-3 dark:border-stone-700">
        {node.parts.map((part, index) => (
          <Part key={index} node={part} onGo={onGo} />
        ))}
      </div>
    </div>
  );
}

/** How a character is put together: its Ideographic Description Sequence, as a tree of parts. */
export default function IdsTree({ ids, onGo }: { ids: string; onGo: (cp: number) => void }) {
  const tree = parseIds(ids);
  return (
    <div>
      {tree ? (
        <Part node={tree} onGo={onGo} />
      ) : (
        // Shown as written where it doesn't read as a tree.
        <div className="flex flex-wrap gap-1.5">
          {tokenizeIds(ids).map((token, index) =>
            IDS_OPERATORS[token] || token.startsWith("{") ? (
              <span key={index} className="text-lg text-muted">
                {token}
              </span>
            ) : (
              <Part key={index} node={{ kind: "char", char: token }} onGo={onGo} />
            )
          )}
        </div>
      )}
      <p className="mt-2 font-mono text-xs text-muted">{ids}</p>
    </div>
  );
}
