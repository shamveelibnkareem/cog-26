import { Suspense } from "react";
import type { Metadata } from "next";
import { StudentPortalClient } from "@/components/student/StudentPortalClient";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Student Portal | Cognizium 2026",
  description: "Official student participant portal, registered event schedules, and scorecards for Cognizium 2026 Zarrah Horizon.",
};

export default function StudentPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-black text-white flex items-center justify-center">
          <LoadingSpinner size="md" label="Loading Student Portal..." />
        </div>
      }
    >
      <StudentPortalClient />
    </Suspense>
  );
}
