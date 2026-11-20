import type { Metadata } from "next";
import { ConceptClient } from "./ConceptClient";

export const metadata: Metadata = {
  title: "Concept Note — Zarrah Horizon | Cognizium 2026",
  description:
    "Explore the philosophy, cosmic precision, and epistemic mandate behind Cognizium 2026: Zarrah Horizon — The Next Decimal.",
  openGraph: {
    title: "Concept Note — Zarrah Horizon | Cognizium 2026",
    description:
      "Explore the philosophy, cosmic precision, and epistemic mandate behind Cognizium 2026: Zarrah Horizon — The Next Decimal.",
    url: "https://www.cognizium.in/concept",
    siteName: "Cognizium 2026",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Concept Note — Zarrah Horizon | Cognizium 2026",
    description:
      "Explore the philosophy, cosmic precision, and epistemic mandate behind Cognizium 2026: Zarrah Horizon — The Next Decimal.",
  },
};

export default function ConceptPage() {
  return <ConceptClient />;
}
