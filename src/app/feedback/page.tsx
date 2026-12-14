import type { Metadata } from "next";
import FeedbackForm from "@/components/forms/FeedbackForm";
import FormSwitch from "@/components/forms/FormSwitch";
import PageShell from "@/components/layout/PageShell";

export const metadata: Metadata = { title: "মতামত — প্রত্ন" };

export default function FeedbackPage() {
  return (
    <PageShell bn="মতামত" en="Feedback">
      <FormSwitch />
      <FeedbackForm />
    </PageShell>
  );
}
