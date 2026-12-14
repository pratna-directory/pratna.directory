"use client";

import { createContext, useContext, type ReactNode } from "react";
import Link from "next/link";
import { bnTerm } from "@/lib/i18n/terms";
import { LANGUAGES } from "@/lib/reference/languages";
import { LANGUAGE_TO_DEFAULT_SCRIPT, SCRIPT_REGISTRY } from "@/lib/scripts/registry";
import { ADMIN_PATH } from "@/lib/admin/path";
import type { LanguageOption } from "@/lib/admin/reference";
import { Field, fieldProps, INPUT, useEditor, useProblems, type Path } from "./fields";

/**
 * One language picker for every part of the form that names a language: etymology stages, the
 * source form, attestations, cognates, sound-alikes and false etymologies. A name picked from the
 * list fills in its usual code and script, and a code fills in its usual script.
 */

interface Languages {
  options: LanguageOption[];
  ids: { names: string; codes: string; scripts: string };
}

const LanguagesContext = createContext<Languages | null>(null);

export function LanguagesProvider({ options, idBase, children }: { options: LanguageOption[]; idBase: string; children: ReactNode }) {
  const ids = { names: `${idBase}-language-names`, codes: `${idBase}-language-codes`, scripts: `${idBase}-scripts` };
  return (
    <LanguagesContext.Provider value={{ options, ids }}>
      <datalist id={ids.names}>
        {options.map((option) => (
          <option key={option.language} value={option.language}>
            {option.lang_iso}
          </option>
        ))}
      </datalist>
      <datalist id={ids.codes}>
        {Object.entries(LANGUAGES).map(([code, language]) => (
          <option key={code} value={code}>
            {language.en}
          </option>
        ))}
      </datalist>
      <datalist id={ids.scripts}>
        {Object.keys(SCRIPT_REGISTRY).map((script) => (
          <option key={script} value={script} />
        ))}
      </datalist>
      {children}
    </LanguagesContext.Provider>
  );
}

export function LanguagesLink({ children }: { children: ReactNode }) {
  return (
    <Link href={`${ADMIN_PATH}/languages`} target="_blank" className="underline decoration-1 underline-offset-2 hover:text-accent">
      {children}
    </Link>
  );
}

/** An English name with no Bengali one yet, which Bengali mode would show in English. */
export const missingBengali = (english: string) => Boolean(english?.trim()) && /[A-Za-z]/.test(english) && bnTerm(english) === english;

/**
 * The language, code and script fields of one item, which keeps them under its own keys: a stage
 * uses language, lang_iso and script_iso, a cognate only lang and script.
 */
export function LanguageFields({ path, keys }: { path: Path; keys: { language?: string; code: string; script: string } }) {
  const { get, set } = useEditor();
  const languages = useContext(LanguagesContext);
  if (!languages) throw new Error("LanguageFields needs a LanguagesProvider");
  const item = get(path) ?? {};
  const codePath = [...path, keys.code];
  const scriptPath = [...path, keys.script];
  const codeProblems = useProblems(codePath);
  const scriptProblems = useProblems(scriptPath);
  const nameProblems = useProblems(keys.language ? [...path, keys.language] : ["\0"]);
  const code: string = item[keys.code] ?? "";
  const unknownCode = Boolean(code) && !(code in LANGUAGES);

  const pickName = (name: string) => {
    if (!keys.language) return;
    const option = languages.options.find((candidate) => candidate.language === name);
    let next = { ...item, [keys.language]: name };
    if (option) next = { ...next, [keys.code]: option.lang_iso, [keys.script]: option.script_iso || item[keys.script] || "" };
    set(path, next);
  };
  const pickCode = (next: string) => {
    const script = item[keys.script] || LANGUAGE_TO_DEFAULT_SCRIPT[next] || "";
    set(path, { ...item, [keys.code]: next, [keys.script]: script });
  };

  return (
    <div className={`grid gap-3 ${keys.language ? "sm:grid-cols-[2fr_1fr_1fr]" : "grid-cols-2"}`}>
      {keys.language && (
        <Field
          label="Language"
          problems={nameProblems}
          hint={
            missingBengali(item[keys.language]) && (
              <>
                No Bengali name yet, so Bengali mode shows English. <LanguagesLink>Add it</LanguagesLink>.
              </>
            )
          }
        >
          <input
            {...fieldProps([...path, keys.language], nameProblems)}
            list={languages.ids.names}
            value={item[keys.language] ?? ""}
            className={INPUT}
            onChange={(event) => pickName(event.target.value)}
          />
        </Field>
      )}
      <Field
        label="Language code"
        problems={codeProblems}
        hint={
          unknownCode ? (
            <LanguagesLink>Add it to the language table</LanguagesLink>
          ) : (
            code && <span>{LANGUAGES[code]?.en}</span>
          )
        }
      >
        <input
          {...fieldProps(codePath, codeProblems)}
          list={languages.ids.codes}
          value={code}
          className={`${INPUT} font-mono`}
          onChange={(event) => pickCode(event.target.value.trim())}
        />
      </Field>
      <Field label="Script" problems={scriptProblems}>
        <input
          {...fieldProps(scriptPath, scriptProblems)}
          list={languages.ids.scripts}
          value={item[keys.script] ?? ""}
          className={`${INPUT} font-mono`}
          onChange={(event) => set(scriptPath, event.target.value.trim())}
        />
      </Field>
    </div>
  );
}
