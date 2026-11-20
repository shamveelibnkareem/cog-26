import type { Metadata } from "next";
import { ScheduleClient } from "./ScheduleClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Official Festival Schedule | Cognizium 2026",
  description: "Official stage schedules, event timelines, and performance venues for Cognizium 2026 Zarrah Horizon.",
};

export default function SchedulePage() {
  return <ScheduleClient />;
}
