import type { ReactNode } from "react";

export default function AboutLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-screen bg-zinc-950 text-white">{children}</div>;
}
