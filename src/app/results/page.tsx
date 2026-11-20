import type { Metadata } from "next";
import { ResultsClient } from "./ResultsClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Official Results | Cognizium 2026",
  description: "Official competition results and event scorecards for Cognizium 2026 Zarrah Horizon.",
};

export default function ResultsPage() {
  return <ResultsClient />;
}
