import type { Metadata } from "next";
import BrochureWrapper from "@/components/brochure/BrochureWrapper";

export const metadata: Metadata = {
  title: "Official Brochure | Cognizium 2026",
  description:
    "Explore the official Cognizium 2026 festival brochure — events, zones, schedules, and the Decimal Voices theme.",
};

export default function BrochurePage() {
  return <BrochureWrapper />;
}
