/**
 * The Concept filter: broad themes a name can belong to, not individual meanings. A new entry
 * lands in the right themes through its semantic tags, so adding a name needs no change here.
 * A theme with no entries yet stays in the menu, greyed out.
 */
export interface Concept {
  value: string;
  bn: string;
  en: string;
  keywords: string[];
}

export const CONCEPTS: Concept[] = [
  {
    value: "divine",
    bn: "ঐশ্বরিক ও পবিত্র",
    en: "Divine & Sacred",
    keywords: ["deity", "deities", "god", "goddess", "divine", "sacred", "holy", "theology", "theophoric", "prophet", "saint", "worship", "blessed"],
  },
  {
    value: "sky",
    bn: "আলো ও আকাশ",
    en: "Light & Sky",
    keywords: ["light", "solar", "sun", "moon", "lunar", "star", "stellar", "dawn", "sky", "radiance", "radiant", "luminous", "fire", "cosmology"],
  },
  {
    value: "nature",
    bn: "প্রকৃতি",
    en: "Nature",
    keywords: ["nature", "water", "river", "sea", "ocean", "rain", "mountain", "summit", "earth", "forest", "tree", "flower", "flora", "fauna", "animal", "bird", "wind", "season"],
  },
  {
    value: "love",
    bn: "প্রেম ও বন্ধন",
    en: "Love & Bonds",
    keywords: ["love", "beloved", "heart", "affection", "tenderness", "emotion", "romanticism", "friendship", "companion", "kinship", "hospitality", "compassion", "devotion"],
  },
  {
    value: "virtue",
    bn: "গুণ ও চরিত্র",
    en: "Virtue & Character",
    keywords: ["virtue", "purity", "pure", "truth", "peace", "harmony", "kindness", "gentleness", "patience", "honesty", "faith", "justice", "humility"],
  },
  {
    value: "wisdom",
    bn: "জ্ঞান ও প্রজ্ঞা",
    en: "Knowledge & Wisdom",
    keywords: ["wisdom", "knowledge", "sage", "learning", "learned", "scholar", "insight", "intellect", "philosophy", "poetry"],
  },
  {
    value: "honour",
    bn: "মর্যাদা ও নেতৃত্ব",
    en: "Honour & Leadership",
    keywords: ["noble", "nobility", "royal", "king", "queen", "prince", "princess", "ruler", "chief", "chieftaincy", "sovereign", "sovereignty", "vizier", "matriarch", "patriarch", "leader", "leadership", "commander", "honour", "honor", "dignity"],
  },
  {
    value: "strength",
    bn: "শক্তি ও সাহস",
    en: "Strength & Courage",
    keywords: ["strength", "strong", "courage", "brave", "bravery", "valor", "valour", "warrior", "hero", "heroic", "victory", "power", "powerful", "lion"],
  },
  {
    value: "beauty",
    bn: "সৌন্দর্য",
    en: "Beauty",
    keywords: ["beauty", "beautiful", "grace", "graceful", "elegance", "elegant", "charm", "adornment", "jewel", "gem"],
  },
  {
    value: "prosperity",
    bn: "সমৃদ্ধি ও সৌভাগ্য",
    en: "Prosperity & Fortune",
    keywords: ["prosperity", "wealth", "wealthy", "fortune", "fortunate", "luck", "lucky", "abundance", "success", "treasure", "gold"],
  },
];

/** Which themes a text belongs to. Whole words only, so "star" doesn't match "start". */
export function conceptsIn(text: string): string[] {
  const lowered = text.toLowerCase();
  return CONCEPTS.filter((concept) =>
    concept.keywords.some((keyword) => new RegExp(`\\b${keyword}s?\\b`).test(lowered))
  ).map((concept) => concept.value);
}
