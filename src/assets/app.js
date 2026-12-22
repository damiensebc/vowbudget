import { calculateWeddingBudget } from "./weddingEngine.mjs";

const esc = (s) => String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

function initCalc(root) {
  const f = (k) => root.querySelector(`[data-field="${k}"]`);
  const set = (k, v) => { const el = root.querySelector(`[data-out="${k}"]`); if (el) el.textContent = v; };
  const bEl = f("budget"), gEl = f("guests"), mEl = f("months"), sEl = f("saved"), curEl = f("currency");

  const render = () => {
    const cur = curEl?.value || "GBP";
    const fmt = (n) => new Intl.NumberFormat(cur === "USD" ? "en-US" : "en-GB", { style: "currency", currency: cur, maximumFractionDigits: 0 }).format(Number(n) || 0);
    const r = calculateWeddingBudget({
      totalBudget: Number(bEl?.value || 20000),
      guests: Number(gEl?.value || 80),
      monthsUntilWedding: Number(mEl?.value || 12),
      currentSavings: Number(sEl?.value || 0),
    });
    set("perGuest", fmt(r.costPerGuest));
    set("venue", fmt(r.cateringEstimate));
    set("buffer", fmt(r.contingencyBuffer));
    set("moSave", fmt(r.monthlySavingsTarget));
    set("wkSave", fmt(r.weeklySavingsTarget));
    set("rem", fmt(r.remainingToSave));
    const list = root.querySelector('[data-out="breakdown"]');
    if (list) {
      list.innerHTML = r.allocations.map((a) => `<tr style="border-bottom:1px solid var(--border);"><td style="padding:8px 4px;">${esc(a.label)}</td><td style="padding:8px 4px;">${Math.round(a.pct * 100)}%</td><td style="padding:8px 4px;font-weight:700;">${fmt(a.amount)}</td><td style="padding:8px 4px;color:var(--ink-soft);">${fmt(a.perGuest)}/guest</td></tr>`).join("");
    }
  };
  [bEl, gEl, mEl, sEl, curEl].forEach((el) => { if (el) { el.addEventListener("input", render); el.addEventListener("change", render); } });
  render();
}

function initFilter() {
  const input = document.querySelector("[data-dir-search]"), cards = document.querySelectorAll("[data-dir-card]"), count = document.querySelector("[data-dir-count]");
  if (!input || !cards.length) return;
  const run = () => { const q = input.value.trim().toLowerCase(); let n = 0; cards.forEach((c) => { const ok = !q || (c.dataset.search || "").toLowerCase().includes(q); c.classList.toggle("hidden", !ok); if (ok) n++; }); if (count) count.textContent = `Showing ${n} of ${cards.length} budget guides`; };
  input.addEventListener("input", run); run();
}

function initCopy() {
  document.querySelectorAll("[data-copy-target]").forEach((btn) => { btn.addEventListener("click", async () => { const t = document.getElementById(btn.dataset.copyTarget); if (!t) return; try { await navigator.clipboard.writeText(t.textContent || ""); } catch {} const o = btn.textContent; btn.textContent = "Copied!"; setTimeout(() => { btn.textContent = o; }, 1400); }); });
}

document.querySelectorAll("[data-wedding-calc]").forEach(initCalc);
initFilter();
initCopy();
