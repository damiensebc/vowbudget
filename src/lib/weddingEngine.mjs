/**
 * Wedding Budget & Savings Allocation Engine (GBP / USD agnostic)
 */

export const CATEGORY_SPLITS = [
  { id: "venue", label: "Venue, Catering & Bar", pct: 0.42 },
  { id: "photo", label: "Photography & Videography", pct: 0.12 },
  { id: "attire", label: "Attire, Rings & Beauty", pct: 0.10 },
  { id: "music", label: "DJ / Band & Entertainment", pct: 0.08 },
  { id: "flowers", label: "Flowers, Styling & Decor", pct: 0.08 },
  { id: "stationery", label: "Invitations & Signage", pct: 0.03 },
  { id: "cake", label: "Cake & Desserts", pct: 0.03 },
  { id: "officiant", label: "Ceremony / Registrar / Legal", pct: 0.04 },
  { id: "transport", label: "Transport & Accommodation", pct: 0.04 },
  { id: "buffer", label: "Contingency Buffer (Recommended)", pct: 0.06 },
];

export function calculateWeddingBudget({ totalBudget = 20000, guests = 80, monthsUntilWedding = 12, currentSavings = 0 } = {}) {
  const budget = Math.max(500, Number(totalBudget) || 20000);
  const g = Math.max(1, Math.round(Number(guests) || 80));
  const m = Math.max(1, Math.round(Number(monthsUntilWedding) || 12));
  const saved = Math.max(0, Number(currentSavings) || 0);

  const allocations = CATEGORY_SPLITS.map((c) => ({
    ...c,
    amount: budget * c.pct,
    perGuest: (budget * c.pct) / g,
  }));

  const remainingToSave = Math.max(0, budget - saved);
  return {
    budget,
    guests: g,
    monthsUntilWedding: m,
    costPerGuest: budget / g,
    cateringEstimate: budget * 0.42,
    contingencyBuffer: budget * 0.06,
    remainingToSave,
    monthlySavingsTarget: remainingToSave / m,
    weeklySavingsTarget: remainingToSave / (m * 4.33),
    allocations,
  };
}
