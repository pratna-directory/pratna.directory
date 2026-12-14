import type { CodaType, ConfidenceTier, PhilologicalConfidence } from "@/types/pratnakosha";
import T from "@/components/i18n/T";
import { toBnDigits } from "@/lib/format";
import { CONFIDENCE_TIERS, tierDefinition } from "@/lib/linguistics/confidence";

const TRACK = "meter-track bg-stone-200 dark:bg-stone-800";
const FILL = "bg-accent";

const TIER_COLOURS: Record<ConfidenceTier, string> = {
  established: "bg-emerald-600 dark:bg-emerald-500",
  probable: "bg-lime-600 dark:bg-lime-500",
  conjectural: "bg-amber-500",
  disputed: "bg-orange-600 dark:bg-orange-500",
  spurious: "bg-rose-600 dark:bg-rose-500",
};

function MeterLabel({ bn, en, value }: { bn: string; en: string; value: { bn: string; en: string } }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-sm">
      <span>
        <T bn={bn} en={en} />
      </span>
      <span className="text-muted">
        <T bn={value.bn} en={value.en} />
      </span>
    </div>
  );
}

/** A 0-100 value as a filled bar. */
export function LevelBar({ bn, en, value }: { bn: string; en: string; value: number }) {
  const rounded = Math.round(value);
  return (
    <div>
      <MeterLabel bn={bn} en={en} value={{ bn: `${toBnDigits(rounded)}/১০০`, en: `${rounded}/100` }} />
      <div
        role="meter"
        aria-label={en}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={rounded}
        className={`mt-1 h-1.5 w-full ${TRACK}`}
      >
        <div className={`h-full ${FILL}`} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

/** Shares of one whole, such as how often a name is given to women and to men. */
export function GenderSplit({ feminine, masculine }: { feminine: number; masculine: number }) {
  return (
    <div>
      <MeterLabel
        bn="কাদের নাম"
        en="Given to"
        value={{
          bn: `মেয়ে ${toBnDigits(feminine)}% · ছেলে ${toBnDigits(masculine)}%`,
          en: `Girls ${feminine}% · Boys ${masculine}%`,
        }}
      />
      <div
        role="img"
        aria-label={`Girls ${feminine}%, boys ${masculine}%`}
        className={`mt-1 flex h-1.5 w-full gap-px ${TRACK}`}
      >
        {feminine > 0 && <div className={`h-full ${FILL}`} style={{ width: `${feminine}%` }} />}
        {masculine > 0 && (
          <div className="h-full bg-stone-400 dark:bg-stone-500" style={{ width: `${masculine}%` }} />
        )}
      </div>
    </div>
  );
}

/** One dot per syllable: filled if it ends in a vowel, hollow if it ends in a consonant. */
export function SyllableDots({ codas }: { codas: CodaType[] }) {
  const open = codas.filter((coda) => coda === "open").length;
  return (
    <div>
      <MeterLabel
        bn="দল বা উচ্চারণের ভাগ"
        en="Syllables"
        value={{ bn: `${toBnDigits(codas.length)}টি`, en: `${codas.length}` }}
      />
      <div
        role="img"
        aria-label={`${codas.length} syllables, ${open} ending in a vowel`}
        className="mt-1.5 flex items-center gap-1.5"
      >
        {codas.map((coda, index) => (
          <span
            key={index}
            className={`h-3 w-3 rounded-full border-2 border-accent ${
              coda === "open" ? FILL : ""
            }`}
          />
        ))}
      </div>
      <p className="mt-1 text-xs text-muted">
        <T bn="ভরাট: স্বরে শেষ · ফাঁকা: ব্যঞ্জনে শেষ" en="Filled: ends in a vowel · Hollow: ends in a consonant" />
      </p>
    </div>
  );
}

/** The five confidence tiers as steps, lit up to the tier this score reaches. */
export function ConfidenceMeter({
  confidence,
  showDescription = false,
}: {
  confidence: PhilologicalConfidence;
  showDescription?: boolean;
}) {
  const tier = tierDefinition(confidence.tier);
  const steps = [...CONFIDENCE_TIERS].reverse();
  const reached = steps.findIndex((step) => step.tier === confidence.tier);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span>
          <T bn={tier.bn} en={tier.en} />
        </span>
        <span className="text-muted">
          <T bn={`${toBnDigits(confidence.score)}%`} en={`${confidence.score}%`} />
        </span>
      </div>
      <div
        role="meter"
        aria-label={`Confidence: ${tier.en}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={confidence.score}
        className="mt-1 flex h-1.5 w-full gap-0.5"
      >
        {steps.map((step, index) => (
          <span
            key={step.tier}
            className={`h-full flex-1 ${index <= reached ? `meter-fill ${TIER_COLOURS[confidence.tier]}` : TRACK}`}
          />
        ))}
      </div>
      {showDescription && (
        <p className="mt-1 text-xs leading-relaxed text-muted">
          <T bn={tier.description.bn} en={tier.description.en} />
        </p>
      )}
    </div>
  );
}
