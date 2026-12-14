import type { VibePreset } from "@/types/pratnakosha";

/** Separate from the engine so the browser's filter menu can use the labels without loading it. */
export const VIBE_LABELS: Record<VibePreset, { bn: string; en: string }> = {
  soft_flowing: { bn: "কোমল ও সুরেলা", en: "Soft & Flowing" },
  melodic_crisp_finish: { bn: "সুরেলা ও স্পষ্ট", en: "Melodic with Crisp Finish" },
  crisp_modern: { bn: "সংক্ষিপ্ত ও তীক্ষ্ণ", en: "Crisp & Modern" },
  grand_resonant: { bn: "গম্ভীর ও ধ্রুপদী", en: "Grand & Resonant" },
};
