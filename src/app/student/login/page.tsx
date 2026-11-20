import type { Metadata } from "next";
import { StudentAvailabilityScreen } from "@/components/student/StudentAvailabilityScreen";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Student Portal Login | Cognizium 2026",
  description: "Official student portal status for Cognizium 2026 Zarrah Horizon.",
};

export default function StudentLoginPage() {
  return <StudentAvailabilityScreen />;
}
