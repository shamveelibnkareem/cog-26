"use client";

import { usePathname } from "next/navigation";
import Footer from "@/components/layout/Footer";

const hiddenRoutes = [
  "/invigilator",
  "/teamleader",
  "/judge",
  "/admin",
  "/login",
  "/student",
  "/brochure",
  "/results",
  "/media",
];

export function ConditionalFooter() {
  const pathname = usePathname();

  if (!pathname) {
    return <Footer />;
  }

  const isHidden = hiddenRoutes.some((route) => pathname.startsWith(route));

  if (isHidden) {
    return null;
  }

  return <Footer />;
}

export default ConditionalFooter;
