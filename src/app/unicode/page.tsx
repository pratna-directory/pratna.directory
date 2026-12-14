import type { Metadata } from "next";
import UnicodeExplorer from "@/components/unicode/UnicodeExplorer";
import UnicodeFrame from "@/components/unicode/UnicodeFrame";
import { canonical } from "@/lib/seo";

export const metadata: Metadata = {
  title: "ইউনিকোড — প্রত্নলিপি",
  description: "Every Unicode character, block by block, with its name, properties and encodings. প্রতিটি ইউনিকোড ক্যারেক্টার, ব্লক ধরে।",
  ...canonical("/unicode"),
};

export default function UnicodePage() {
  return (
    <UnicodeFrame>
      <UnicodeExplorer />
    </UnicodeFrame>
  );
}
