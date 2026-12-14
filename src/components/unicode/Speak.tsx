"use client";

import { useEffect, useState } from "react";
import { Volume2 } from "lucide-react";
import { useLang } from "@/components/i18n/LanguageProvider";
import { say, UL } from "@/lib/unicode/labels";

/**
 * Reads text aloud with the browser's own voices: Mandarin or Japanese. Hidden where the browser has no
 * speech, or no voice for the language.
 */
export default function Speak({ text, lang, className = "" }: { text: string; lang: "zh-CN" | "ja-JP"; className?: string }) {
  const { lang: siteLang } = useLang();
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const check = () => {
      const voices = window.speechSynthesis.getVoices();
      // Some browsers list no voices until asked; let those try.
      setAvailable(voices.length === 0 || voices.some((voice) => voice.lang.replace("_", "-").startsWith(lang.slice(0, 2))));
    };
    check();
    window.speechSynthesis.addEventListener("voiceschanged", check);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", check);
  }, [lang]);

  if (!available || !text) return null;
  const label = say(lang === "ja-JP" ? UL.learner.hear_japanese : UL.learner.hear_mandarin, siteLang);
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={(event) => {
        event.stopPropagation();
        const synth = window.speechSynthesis;
        synth.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = lang;
        utterance.rate = 0.85;
        const voice = synth.getVoices().find((each) => each.lang.replace("_", "-") === lang) ?? synth.getVoices().find((each) => each.lang.startsWith(lang.slice(0, 2)));
        if (voice) utterance.voice = voice;
        synth.speak(utterance);
      }}
      className={`inline-flex h-6 w-6 shrink-0 items-center justify-center text-muted hover:text-accent ${className}`}
    >
      <Volume2 className="h-3.5 w-3.5" />
    </button>
  );
}
