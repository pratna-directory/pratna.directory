import type { Metadata } from "next";
import FormSwitch from "@/components/forms/FormSwitch";
import RequestForm from "@/components/forms/RequestForm";
import RequestInstructions from "@/components/forms/RequestInstructions";
import PageShell from "@/components/layout/PageShell";

export const metadata: Metadata = { title: "নতুন নামের অনুরোধ — প্রত্নকোষ" };

export default async function RequestPage({
  searchParams,
}: {
  searchParams: Promise<{ name?: string | string[] }>;
}) {
  const { name } = await searchParams;

  return (
    <PageShell bn="নতুন নামের অনুরোধ" en="Request a name">
      <FormSwitch />
      <RequestInstructions />
      <RequestForm requestedName={typeof name === "string" ? name : ""} />
    </PageShell>
  );
}
