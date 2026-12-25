import { describe, expect, it } from "vitest";

import {
  BENCHMARK_METHOD,
  BENCHMARK_VERIFIED,
  CAPABILITIES,
  COMPETITOR_EDGES,
  DIFFERENTIATORS,
  PRODUCTS,
  STATE_LABEL,
  type BenchmarkState,
} from "@/lib/services/benchmark";

const STATES: readonly BenchmarkState[] = ["yes", "partial", "no", "not-yet"];

describe("benchmark data", () => {
  it("is a dated snapshot with sources for every product", () => {
    expect(BENCHMARK_VERIFIED).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(BENCHMARK_METHOD).toContain("Public information only");
    expect(PRODUCTS.length).toBeGreaterThanOrEqual(7);
    expect(new Set(PRODUCTS.map((p) => p.id)).size).toBe(PRODUCTS.length);
    for (const product of PRODUCTS) {
      expect(product.name.trim().length).toBeGreaterThan(0);
      expect(product.tagline.trim().length).toBeGreaterThan(0);
      expect(product.bestFor.trim().length).toBeGreaterThan(0);
      expect(product.price.trim().length).toBeGreaterThan(0);
      expect(product.sources.length).toBeGreaterThan(0);
      for (const source of product.sources) {
        expect(source.url).toMatch(/^https:\/\//);
        expect(source.label.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it("has a valid, labelled cell for every capability of every product", () => {
    for (const state of STATES) expect(STATE_LABEL[state].length).toBeGreaterThan(0);
    for (const product of PRODUCTS) {
      for (const capability of CAPABILITIES) {
        const cell = product.cells[capability.id];
        expect(cell, `${product.id}.${capability.id}`).toBeDefined();
        expect(STATES).toContain(cell.state);
        if (cell.state !== "no") expect(cell.note?.trim().length, `${product.id}.${capability.id}`).toBeGreaterThan(0);
      }
    }
  });

  it("keeps ConvoPilot first and our own claims honest", () => {
    const us = PRODUCTS[0];
    expect(us.id).toBe("convopilot");
    expect(us.cells.openSource.state).toBe("yes");
    expect(us.cells.ownKey.state).toBe("yes");
    expect(us.cells.approval.state).toBe("yes");
    expect(us.cells.ledger.state).toBe("yes");
    expect(us.cells.evidence.state).toBe("yes");
    expect(us.cells.sync.state).toBe("not-yet");
    expect(us.cells.externalAgents.state).toBe("not-yet");
    // The positioning copy says no reviewed competitor publishes a per-run cost ledger yet.
    expect(PRODUCTS.filter((p) => p.kind !== "convopilot" && p.cells.ledger.state === "yes")).toHaveLength(0);
  });

  it("keeps the differentiators and honest competitor edges populated", () => {
    expect(DIFFERENTIATORS.length).toBeGreaterThanOrEqual(4);
    expect(COMPETITOR_EDGES.length).toBeGreaterThanOrEqual(4);
    for (const item of [...DIFFERENTIATORS, ...COMPETITOR_EDGES]) {
      expect(item.title.trim().length).toBeGreaterThan(0);
      expect(item.body.trim().length).toBeGreaterThan(0);
    }
  });
});
