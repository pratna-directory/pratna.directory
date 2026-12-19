import HomeLogotype from "@/components/home/HomeLogotype";
import IntroReveal from "@/components/home/IntroReveal";
import TodayPeek from "@/components/home/TodayPeek";
import TodayRow from "@/components/home/TodayRow";
import NameSearch from "@/components/search/NameSearch";
import { getSearchIndex } from "@/lib/data/indexer";
import { moonDay } from "@/lib/moonData";
import { canonical } from "@/lib/seo";
import { today } from "@/lib/today";

export const metadata = canonical("/");

// Rendered per request, for the day's picks and for the tab in the address (/?face=shastra) to arrive drawn.
export const dynamic = "force-dynamic";

/**
 * প্রত্ন's homepage: its name over the four pillars' search, filling the first screen, then the day's row, a pick from
 * each pillar under its name. The first visit opens with the mark (IntroReveal).
 */
export default async function HomePage() {
  const rows = getSearchIndex();
  const picks = today(rows);
  const moon = await moonDay();
  return (
    <main className="flex flex-1 flex-col pb-16">
      <IntroReveal />
      <NameSearch rows={rows} logo={<HomeLogotype className="h-[92px] w-auto max-w-full md:h-[110px]" />} />
      <div className="px-4 sm:px-6 [view-transition-name:face-panel]">
        <TodayPeek>
          <TodayRow {...picks} moon={moon} />
        </TodayPeek>
      </div>
    </main>
  );
}
