import { describe, expect, it } from "vitest";

import { failureLabel, formatCost, formatDuration, workflowLabel } from "@/lib/services/agent-desk";

describe("Agent Desk formatting", () => {
  it("formats micro-dollar costs for tiny and normal runs", () => {
    expect(formatCost(0)).toBe("$0.00");
    expect(formatCost(42)).toBe("<$0.0001");
    expect(formatCost(12_345)).toBe("$0.0123");
    expect(formatCost(1_230_000)).toBe("$1.23");
  });

  it("formats durations from milliseconds to minutes", () => {
    expect(formatDuration(850)).toBe("850 ms");
    expect(formatDuration(4_200)).toBe("4.2 s");
    expect(formatDuration(65_000)).toBe("1m 05s");
  });

  it("turns workflow and error codes into plain-language labels", () => {
    expect(workflowLabel("analyzeThread")).toBe("Analyzed a conversation");
    expect(workflowLabel("extractCommitments")).toBe("Found commitments");
    expect(failureLabel("timeout")).toBe("Timed out");
    expect(failureLabel("daily_limit")).toBe("Daily AI limit reached");
    expect(failureLabel("some_new_code")).toBe("Something went wrong");
    expect(failureLabel(null)).toBe("Failed");
  });
});
