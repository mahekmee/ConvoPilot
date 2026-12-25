import type { Metadata } from "next";

import { ProtectedPage } from "../protected-page";

import { BenchmarkView } from "./benchmark-view";

export const metadata: Metadata = { title: "Benchmark" };

export default function BenchmarkPage() {
  return (
    <ProtectedPage
      wide
      title="Benchmark"
      description="How ConvoPilot compares with the tools people use for inbox AI and agent approvals — what we solve that they do not, and where they are still ahead. A dated snapshot from public sources."
    >
      {() => <BenchmarkView />}
    </ProtectedPage>
  );
}
