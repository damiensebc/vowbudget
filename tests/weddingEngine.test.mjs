import test from "node:test";
import assert from "node:assert/strict";
import { calculateWeddingBudget, CATEGORY_SPLITS } from "../src/lib/weddingEngine.mjs";

test("Category splits sum to 100%", () => {
  const sum = CATEGORY_SPLITS.reduce((a, c) => a + c.pct, 0);
  assert.ok(Math.abs(sum - 1.0) < 0.0001);
});

test("calculateWeddingBudget computes cost-per-guest and monthly savings accurately", () => {
  const r = calculateWeddingBudget({ totalBudget: 24000, guests: 80, monthsUntilWedding: 12, currentSavings: 6000 });
  assert.equal(r.costPerGuest, 300);
  assert.equal(r.remainingToSave, 18000);
  assert.equal(r.monthlySavingsTarget, 1500);
  assert.equal(r.allocations.length, 10);
});
