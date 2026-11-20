import type { Metadata } from "next";
import { StudentAvailabilityScreen } from "@/components/student/StudentAvailabilityScreen";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Student Profile | Cognizium 2026",
  description: "Official student profile status for Cognizium 2026 Zarrah Horizon.",
};

export default function StudentProfilePage() {
  return <StudentAvailabilityScreen />;
}
