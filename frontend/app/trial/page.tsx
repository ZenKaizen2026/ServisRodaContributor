import type { Metadata } from "next";
import { Suspense } from "react";
import { TrialPage } from "@/components/customer/TrialPage";

export const metadata: Metadata = {
  title: "Customer Trial — ServisRoda",
  description:
    "Activate a 24-hour ServisRoda trial, preview account options, and explore the customer portal without a password.",
};

export default function CustomerTrialPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FFF9F5]" />}>
      <TrialPage />
    </Suspense>
  );
}
