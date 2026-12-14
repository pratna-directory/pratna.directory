import { Fragment } from "react";
import Link from "next/link";
import T from "@/components/i18n/T";
import type { ShastraShelf } from "@/lib/shastra/types";

/**
 * প্রত্নশাস্ত্র › বেদ › যজুর্বেদ › কৃষ্ণ যজুর্বেদ: the library, then each shelf a work stands on. The shelves are
 * named, not linked: the library lists works, each with its shelves above its title, rather than shelves.
 */
export default function ShelfTrail({ shelf = [] }: { shelf?: ShastraShelf[] }) {
  return (
    <>
      <Link href="/shastra" className="hover:text-accent">
        <T bn="প্রত্নশাস্ত্র" en="Pratnashastra" />
      </Link>
      {shelf.map((each) => (
        <Fragment key={each.id}>
          {" › "}
          <T bn={each.title.bn} en={each.title.en} />
        </Fragment>
      ))}
    </>
  );
}
