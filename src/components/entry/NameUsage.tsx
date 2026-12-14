import type { NamePosition, NameUsage as NameUsageData } from "@/types/pratnakosha";
import T from "@/components/i18n/T";

const POSITIONS: Record<NamePosition, { bn: string; en: string }> = {
  first: { bn: "প্রথম", en: "first" },
  middle: { bn: "মধ্য", en: "middle" },
  last: { bn: "শেষ", en: "last" },
};

/** Connectors and bound parts aren't names by themselves, so a name's sound figures don't apply. */
export function isWholeName(usage?: NameUsageData): boolean {
  return usage?.kind !== "connector" && usage?.kind !== "bound";
}

/** Whether there's anything to say, so that callers don't leave an empty slot on the page. */
export function hasNameUsage(usage?: NameUsageData): boolean {
  return !isWholeName(usage) || Boolean(usage?.positions?.length);
}

/** Where a name goes in a full name, or what kind of piece it is if it isn't a name by itself. */
export default function NameUsage({ usage }: { usage?: NameUsageData }) {
  if (usage?.kind === "connector") {
    return <T bn="সংযোজক: নাম ও পিতা-মাতার নামের মাঝে বসে" en="Connector: stands between a name and a parent's name" />;
  }
  if (usage?.kind === "bound") {
    return <T bn="বদ্ধ অংশ: নামের ভেতরে জুড়ে বসে, একা বসে না" en="Bound part: attaches inside a name, and doesn't stand alone" />;
  }
  const positions = (usage?.positions ?? []).filter((position) => POSITIONS[position]);
  if (positions.length === 0) return null;
  return (
    <T
      bn={`সাধারণত নামের ${positions.map((position) => POSITIONS[position].bn).join(" বা ")} অংশে`}
      en={`Usually a ${positions.map((position) => POSITIONS[position].en).join(" or ")} name`}
    />
  );
}
