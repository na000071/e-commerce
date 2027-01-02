import type { ReactNode } from "react";
import { privatePage } from "@/lib/page-metadata";

export const metadata = privatePage;

export default function AuthLayout({ children }: { children: ReactNode }) {
  return children;
}
