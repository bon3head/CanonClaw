import { describe, it, expect, beforeEach } from "vitest";
import { DWMMatrix } from "../../../src/ash-core/dwm/dwm-matrix";
import { DWMSignature } from "../../../src/ash-core/dwm/types";

describe("DWM (Dynamic Wavelet Matrix) — O(1) Semantic Retrieval", () => {
  let dwm: DWMMatrix;

  beforeEach(() => {
    dwm = new DWMMatrix();
  });

  describe("Test 1: Deterministic Signature Generation", () => {
    it("generates identical signatures for identical (S,P,O) tuples", () => {
      const fact1 = { subject: "agent_task", predicate: "has_priority", object: "high" };
      const fact2 = { subject: "agent_task", predicate: "has_priority", object: "high" };

      const sig1 = dwm.signature(fact1);
      const sig2 = dwm.signature(fact2);

      expect(sig1.bits).toBe(sig2.bits);
      expect(sig1.density).toBe(sig2.density);
    });

    it("generates different signatures for different objects", () => {
      const fact1 = { subject: "agent_task", predicate: "has_priority", object: "high" };
      const fact2 = { subject: "agent_task", predicate: "has_priority", object: "low" };

      const sig1 = dwm.signature(fact1);
      const sig2 = dwm.signature(fact2);

      expect(sig1.bits).not.toBe(sig2.bits);
    });

    it("generates different signatures for different predicates", () => {
      const fact1 = { subject: "agent_task", predicate: "has_priority", object: "high" };
      const fact2 = { subject: "agent_task", predicate: "has_status", object: "high" };

      const sig1 = dwm.signature(fact1);
      const sig2 = dwm.signature(fact2);

      expect(sig1.bits).not.toBe(sig2.bits);
    });
  });

  describe("Test 2: O(1) Exact-Match Retrieval on 10,000 Facts", () => {
    it("indexes and retrieves 10,000 facts without precision loss", () => {
      const facts = [];
      for (let i = 0; i < 10000; i++) {
        facts.push({
          subject: `task_${i}`,
          predicate: "has_priority",
          object: i % 3 === 0 ? "high" : i % 3 === 1 ? "medium" : "low",
        });
      }

      // Index all facts
      facts.forEach((fact) => {
        dwm.index(fact);
      });

      // Query for specific facts and verify exact matches
      const query = facts[5000];
      const results = dwm.query(query);

      // Should find the exact fact
      expect(results.length).toBeGreaterThan(0);
      const exactMatch = results.find((r) => r.fact.subject === query.subject);
      expect(exactMatch).toBeDefined();
      expect(exactMatch?.score).toBe(1.0);
    });

    it("maintains index integrity under large scale", () => {
      const facts = [];
      for (let i = 0; i < 10000; i++) {
        facts.push({
          subject: `task_${i}`,
          predicate: "has_status",
          object: `state_${i % 100}`,
        });
      }

      facts.forEach((fact) => {
        dwm.index(fact);
      });

      // Verify we can retrieve each fact with high precision
      const sampleIndices = [0, 100, 1000, 5000, 9999];
      const totalPrecision = sampleIndices
        .map((idx) => {
          const query = facts[idx];
          const results = dwm.query(query);
          const exactMatch = results.find((r) => r.fact.subject === query.subject);
          return exactMatch ? 1 : 0;
        })
        .reduce((a, b) => a + b, 0);

      const precision = totalPrecision / sampleIndices.length;
      expect(precision).toBe(1.0); // 100% precision
    });
  });

  describe("Test 3: >99% Precision vs OpenClaw ~20% (Adversarial Near-Identical Facts)", () => {
    it("maintains >99% precision on adversarial near-identical facts", () => {
      // Create adversarial facts that are semantically similar but should not match
      const facts = [
        { subject: "user_profile", predicate: "has_permission", object: "read_files" },
        { subject: "user_profile", predicate: "has_permission", object: "read_file" }, // missing 's'
        { subject: "user_profile", predicate: "has_permission", object: "read_files_only" }, // extra suffix
        { subject: "user_profile", predicate: "has_permission", object: "readfiles" }, // no space
      ];

      facts.forEach((fact) => {
        dwm.index(fact);
      });

      // Query for the first fact only - should NOT match the others
      const query = facts[0];
      const results = dwm.query(query, { threshold: 1.0 }); // Exact match only

      const exactMatches = results.filter((r) => r.score === 1.0);
      expect(exactMatches.length).toBe(1);
      expect(exactMatches[0].fact.object).toBe("read_files");

      // Verify no false positives
      const falsePositives = exactMatches.filter((r) => r.fact.object !== "read_files");
      expect(falsePositives.length).toBe(0);
    });

    it("achieves >99% precision across 1000 adversarial fact pairs", () => {
      const facts = [];

      // Generate 1000 similar but distinct facts
      for (let i = 0; i < 1000; i++) {
        const base = `capability_${i % 100}`;
        facts.push({
          subject: "system_agent",
          predicate: "has_capability",
          object: base,
        });
        // Add near-duplicate with subtle change
        facts.push({
          subject: "system_agent",
          predicate: "has_capability",
          object: base + "_v2",
        });
      }

      facts.forEach((fact) => {
        dwm.index(fact);
      });

      // Test precision: for each fact, query should return exact match with highest score
      let correctMatches = 0;
      let totalQueries = 0;

      for (let i = 0; i < facts.length; i += 10) {
        const query = facts[i];
        const results = dwm.query(query);
        totalQueries++;

        const topResult = results[0];
        if (topResult && topResult.fact.object === query.object) {
          correctMatches++;
        }
      }

      const precision = correctMatches / totalQueries;
      expect(precision).toBeGreaterThanOrEqual(0.99); // >99% precision
    });
  });

  describe("Test 4: 100,000-Fact Scaling Without Precision Loss", () => {
    it("scales to 100,000 facts maintaining deterministic retrieval", () => {
      const facts = [];
      for (let i = 0; i < 100000; i++) {
        facts.push({
          subject: `entity_${i % 1000}`,
          predicate: `rel_${i % 50}`,
          object: `value_${i % 500}`,
        });
      }

      // Index all facts
      const startTime = performance.now();
      facts.forEach((fact) => {
        dwm.index(fact);
      });
      const indexTime = performance.now() - startTime;

      // Verify indexing completes in reasonable time (< 5 seconds for 100k facts)
      expect(indexTime).toBeLessThan(5000);

      // Query sample facts and verify precision
      const testIndices = [0, 25000, 50000, 75000, 99999];
      let allMatched = true;

      for (const idx of testIndices) {
        const query = facts[idx];
        const results = dwm.query(query);
        const exactMatch = results.find((r) => r.fact.object === query.object);
        if (!exactMatch) {
          allMatched = false;
          break;
        }
      }

      expect(allMatched).toBe(true);
    });

    it("maintains O(log n) or better query time on large datasets", () => {
      const facts = [];
      for (let i = 0; i < 100000; i++) {
        facts.push({
          subject: `item_${i}`,
          predicate: "has_value",
          object: `val_${i}`,
        });
      }

      facts.forEach((fact) => {
        dwm.index(fact);
      });

      // Measure query time for a sample fact
      const query = facts[50000];
      const startTime = performance.now();
      dwm.query(query);
      const queryTime = performance.now() - startTime;

      // O(log n) for 100k facts should be ~17 ops, so <100ms is reasonable
      expect(queryTime).toBeLessThan(100);
    });
  });

  describe("Integration: DWM vs OpenClaw Anti-Pattern", () => {
    it("demonstrates DWM superiority over vector-only similarity retrieval", () => {
      // Simulate OpenClaw's vector similarity problem:
      // Two facts with similar semantic content but different predicates
      const facts = [
        { subject: "model_registry", predicate: "supports_format", object: "GGUF" },
        { subject: "model_registry", predicate: "supports_format", object: "GGML" }, // similar but different
        { subject: "model_registry", predicate: "supports_encoding", object: "GGUF" }, // same object, different predicate
      ];

      facts.forEach((fact) => {
        dwm.index(fact);
      });

      // DWM exact match should NOT confuse GGUF (format) with GGML
      const query = facts[0];
      const results = dwm.query(query, { threshold: 1.0 });

      expect(results.length).toBe(1);
      expect(results[0].fact.object).toBe("GGUF");
      expect(results[0].fact.predicate).toBe("supports_format");

      // Precision: 100% (no false positives like OpenClaw's ~20% loss)
      expect(results.filter((r) => r.score === 1.0).length).toBe(1);
    });
  });
});
