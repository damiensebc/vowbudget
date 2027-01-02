import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { calculateWeddingBudget } from "../src/lib/weddingEngine.mjs";
import {
  buildDatasetJsonLd,
  buildGeoFiles,
  isTrackedAffiliateUrl,
  partnerLinkAttrs,
  renderPartnerCaptureModal,
  sortAffiliatesTrackedFirst,
} from "./geoAffiliateHelper.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist");
const config = JSON.parse(fs.readFileSync(path.join(ROOT, "config", "site.config.json"), "utf8"));
const scenarios = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "scenarios.json"), "utf8"));
const siteUrl = config.siteUrl.replace(/\/+$/, "");

const esc = (s) => String(s ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const ensureDir = (d) => fs.mkdirSync(d, { recursive: true });
const writeOut = (rel, c) => { const f = path.join(DIST, rel); ensureDir(path.dirname(f)); fs.writeFileSync(f, c, "utf8"); };
const copyFile = (s, d) => { const f = path.join(DIST, d); ensureDir(path.dirname(f)); fs.copyFileSync(path.join(ROOT, s), f); };

if (fs.existsSync(DIST)) fs.rmSync(DIST, { recursive: true, force: true });
ensureDir(DIST);
copyFile("src/assets/styles.css", "assets/styles.css");
copyFile("src/assets/og-product.png", "assets/og-product.png");

const buildDigitalOffer = ({ name, price, url, sku, currency = "GBP", country = "GB" }) => ({
  "@type": "Offer",
  name,
  sku,
  price: String(price),
  priceCurrency: currency,
  availability: "https://schema.org/InStock",
  url,
  shippingDetails: {
    "@type": "OfferShippingDetails",
    shippingRate: { "@type": "MonetaryAmount", value: "0", currency },
    shippingDestination: { "@type": "DefinedRegion", addressCountry: country },
    deliveryTime: {
      "@type": "ShippingDeliveryTime",
      handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 0, unitCode: "DAY" },
      transitTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 0, unitCode: "DAY" },
    },
  },
  hasMerchantReturnPolicy: {
    "@type": "MerchantReturnPolicy",
    applicableCountry: country,
    returnPolicyCategory: "https://schema.org/MerchantReturnNotPermitted",
  },
});
copyFile("src/assets/app.js", "assets/app.js");
copyFile("src/lib/weddingEngine.mjs", "assets/weddingEngine.mjs");

writeOut("downloads/wedding-12-month-countdown.ics", `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//VowBudget//12 Month Wedding Checklist//EN
CALSCALE:GREGORIAN
BEGIN:VEVENT
UID:w12m@vowbudget
DTSTAMP:20261222T000000Z
DTSTART;VALUE=DATE:20270115
SUMMARY:Month 12: Set Wedding Budget, Guest Estimate & Book Venue
END:VEVENT
BEGIN:VEVENT
UID:w9m@vowbudget
DTSTAMP:20261222T000000Z
DTSTART;VALUE=DATE:20270415
SUMMARY:Month 9: Book Photographer, Catering, DJ/Band & Send Save-the-Dates
END:VEVENT
BEGIN:VEVENT
UID:w6m@vowbudget
DTSTAMP:20261222T000000Z
DTSTART;VALUE=DATE:20270715
SUMMARY:Month 6: Book Flowers, Hair/Makeup, Cake & Attire Fittings
END:VEVENT
BEGIN:VEVENT
UID:w1m@vowbudget
DTSTAMP:20261222T000000Z
DTSTART;VALUE=DATE:20271201
SUMMARY:Month 1: Final Headcount, Seating Chart & Vendor Balance Payments
END:VEVENT
END:VCALENDAR
`);

const sitemap = [];
const reg = (route, html, { priority = "0.75", changefreq = "monthly" } = {}) => {
  const norm = route === "/" ? "/" : `/${route.replace(/^\/+|\/+$/g, "")}/`;
  writeOut(norm === "/" ? "index.html" : `${norm.slice(1)}index.html`, html);
  sitemap.push({ loc: `${siteUrl}${norm}`, lastmod: config.lastUpdated, changefreq, priority });
};
const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`;
const amazonUrl = (item) => {
  const tag = (config.amazonAssociateTag || "").trim();
  if (!tag) return item.url;
  const sep = item.url.includes("?") ? "&" : "?";
  return `${item.url}${sep}tag=${encodeURIComponent(tag)}`;
};
const renderAmazonProducts = () => {
  const items = Array.isArray(config.amazonProducts) ? config.amazonProducts : [];
  if (items.length === 0) return "";
  return `<div style="margin-top:30px;"><h2 style="margin:0 0 8px;">Wedding Planning Essentials (Amazon UK)</h2><p style="font-size:0.9rem;color:var(--ink-soft);margin:0 0 16px;">Handpicked organisers, guest book kits, wax seals, and table styling picks to stretch your budget further. As an Amazon Associate I earn from qualifying purchases.</p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:16px;">${items.map((p) => `<div class="card" style="display:flex;flex-direction:column;"><div class="mtd-pill" style="align-self:flex-start;margin-bottom:8px;">${esc(p.badge)}</div><h3 style="margin:0 0 6px;">${esc(p.title)}</h3><p style="font-size:0.9rem;margin:0 0 10px;">${esc(p.bestFor)}</p><ul style="font-size:0.86rem;padding-left:18px;margin:0 0 14px;">${(p.highlights || []).map((h) => `<li>${esc(h)}</li>`).join("")}</ul><a class="btn btn-secondary btn-sm" style="margin-top:auto;" href="${esc(amazonUrl(p))}" target="_blank" rel="noopener noreferrer sponsored">${esc(p.ctaLabel || "Browse on Amazon UK")} &rarr;</a></div>`).join("")}</div></div>`;
};
const affGrid = () => `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:16px;">${sortAffiliatesTrackedFirst(config.affiliates).map((a) => `<div class="card" style="display:flex;flex-direction:column;"><div class="mtd-pill" style="align-self:flex-start;margin-bottom:8px;">${esc(a.badge)}</div><h3 style="margin:0 0 6px;">${esc(a.name)}</h3><p style="font-size:0.84rem;color:var(--ink-soft);margin:0 0 8px;">${esc(a.priceNote)}</p><p style="font-size:0.9rem;">${esc(a.bestFor)}</p><a class="btn btn-secondary btn-sm" style="margin-top:auto;" href="${esc(a.url)}" target="_blank" rel="noopener sponsored"${partnerLinkAttrs(a)}>Visit ${esc(a.name)} &rarr;</a></div>`).join("")}</div>`;

const cfAnalytics = config.cloudflareAnalyticsToken ? `\n<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token":"${esc(config.cloudflareAnalyticsToken)}"}'></script>` : "";
const skimlinksScript = config.skimlinksPublisherId ? `\n<script defer src="https://s.skimresources.com/js/${esc(config.skimlinksPublisherId)}.skimlinks.js"></script>` : "";
const layout = ({ title, description, canonicalPath, ldBlocks = [], body, isHome = false }) => `<!DOCTYPE html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(siteUrl + canonicalPath)}">
<meta property="og:type" content="${isHome ? "website" : "article"}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">
<meta name="google-site-verification" content="${esc(config.gscVerification)}">
<link rel="stylesheet" href="/assets/styles.css">${ldBlocks.map(ld).join("\n")}${cfAnalytics}
</head><body>
<header class="site-header"><div class="container nav-inner">
  <a class="brand" href="/"><span class="brand-mark" style="border-bottom-color:#ec4899;">VB</span><span>${esc(config.brand)}</span></a>
  <nav class="nav-links"><a href="/#budgets">Budgets (${scenarios.length})</a><a href="/guest-cost-calculator/">Guest Cost</a><a href="/wedding-planners/">Planners</a><a class="btn btn-primary btn-sm" href="/toolkit/">Command Center (£${config.tier1LaunchPriceGbp})</a></nav>
</div></header>
<main>${body}</main>
<footer class="site-footer"><div class="container"><div class="footer-grid">
  <div><h4>${esc(config.brand)}</h4><p style="color:#94a3b8;margin:0 0 10px;">Free wedding budget allocator, cost-per-guest estimator &amp; monthly savings planner for UK &amp; US couples.</p><a href="/downloads/wedding-12-month-countdown.ics" download>Download Free 12-Month .ics</a></div>
  <div><h4>Wedding Tools</h4><ul><li><a href="/">Wedding Budget Calculator</a></li><li><a href="/guest-cost-calculator/">Cost-Per-Guest Calculator</a></li><li><a href="/wedding-planners/">Planner White-Label Kit (£${config.tier2LaunchPriceGbp})</a></li><li><a href="/partners/">Partners &amp; Sponsorships</a></li><li><a href="/embed/">Free Embeddable Widget</a></li></ul></div>
  <div><h4>Popular Budgets</h4><ul>${scenarios.slice(0, 6).map((s) => `<li><a href="/budgets/${s.slug}/">${esc(s.title)}</a></li>`).join("")}</ul></div>
</div><div style="border-top:1px solid rgba(255,255,255,0.12);margin-top:20px;padding-top:14px;font-size:0.84rem;display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;"><strong style="color:#e2e8f0;">Related free tools:</strong><a href="https://quarterkituk.co.uk/" target="_blank" rel="noopener">QuarterKit UK</a><a href="https://invoicemint-90u.pages.dev/" target="_blank" rel="noopener">InvoiceMint</a><a href="https://damiensebc.github.io/landlordready-uk/" target="_blank" rel="noopener">LandlordReady UK</a><a href="https://scorpshift-us.pages.dev/" target="_blank" rel="noopener">SCorpShift US</a></div><div class="footer-legal"><p style="margin:0;">100% browser-side calculator — zero cookies, zero data stored. Some links may be partner links. &copy; ${new Date().getFullYear()} ${esc(config.brand)}.</p></div></div></footer>
${renderPartnerCaptureModal({
  brand: config.brand,
  leadFormAction: config.leadFormAction || "",
  toolkitUrl: "/toolkit/",
  toolkitLabel: `Wedding Command Center (£${config.tier1LaunchPriceGbp})`,
  livePartner: config.affiliates.find((a) => isTrackedAffiliateUrl(a.url)) || null,
})}
<script type="module" src="/assets/app.js"></script>${skimlinksScript}</body></html>`;

const calcWidget = ({ budget = 20000, guests = 80, cur = "GBP", heading = "Interactive Wedding Budget & Savings Calculator" } = {}) => `<div class="card" data-wedding-calc id="calculator">
  <h2 style="margin-top:0;">${esc(heading)}</h2>
  <div class="two-col" style="margin-bottom:14px;">
    <div>
      <div class="field"><label for="wbCur">Currency</label><select id="wbCur" data-field="currency" style="width:100%;padding:10px;border:1px solid var(--border-strong);border-radius:var(--radius-sm);"><option value="GBP"${cur === "GBP" ? " selected" : ""}>GBP (£)</option><option value="USD"${cur === "USD" ? " selected" : ""}>USD ($)</option></select></div>
      <div class="field"><label for="wbBud">Total Wedding Budget</label><input id="wbBud" type="number" step="500" data-field="budget" value="${budget}" style="width:100%;padding:10px;border:1px solid var(--border-strong);border-radius:var(--radius-sm);"></div>
      <div class="field"><label for="wbG">Guest Count</label><input id="wbG" type="number" min="1" max="1000" data-field="guests" value="${guests}" style="width:100%;padding:10px;border:1px solid var(--border-strong);border-radius:var(--radius-sm);"></div>
    </div>
    <div>
      <div class="field"><label for="wbM">Months Until Wedding</label><input id="wbM" type="number" min="1" max="60" data-field="months" value="12" style="width:100%;padding:10px;border:1px solid var(--border-strong);border-radius:var(--radius-sm);"></div>
      <div class="field"><label for="wbS">Already Saved</label><input id="wbS" type="number" step="250" data-field="saved" value="0" style="width:100%;padding:10px;border:1px solid var(--border-strong);border-radius:var(--radius-sm);"></div>
    </div>
  </div>
  <div class="kpi-grid" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr));margin-bottom:16px;">
    <div class="kpi-box"><div class="kpi-label">Cost Per Guest</div><div class="kpi-value" data-out="perGuest">—</div></div>
    <div class="kpi-box"><div class="kpi-label">Venue &amp; Catering (42%)</div><div class="kpi-value" data-out="venue">—</div></div>
    <div class="kpi-box"><div class="kpi-label">Safety Buffer (6%)</div><div class="kpi-value" data-out="buffer">—</div></div>
    <div class="kpi-box highlight"><div class="kpi-label">Save Per Month</div><div class="kpi-value" data-out="moSave">—</div><div style="font-size:0.78rem;color:var(--ink-soft);"><span data-out="wkSave">—</span>/wk</div></div>
  </div>
  <table style="width:100%;border-collapse:collapse;"><thead><tr style="text-align:left;border-bottom:2px solid var(--border);"><th>Category</th><th>Share</th><th>Allocation</th><th>Per Guest</th></tr></thead><tbody data-out="breakdown"></tbody></table>
</div>`;

reg("/", layout({
  isHome: true,
  title: `VowBudget — Free Wedding Budget Breakdown & Cost-Per-Guest Calculator`,
  description: "Plan your entire wedding budget in 60 seconds: 10-category allocation, cost-per-guest math, monthly savings target & 45+ UK/US budget templates.",
  canonicalPath: "/",
  ldBlocks: [
    buildDatasetJsonLd({
      config,
      siteUrl,
      name: "UK & US Wedding Budget Allocation & Cost-Per-Guest Dataset",
      description: "10-category wedding budget benchmarks, guest cost multipliers, and monthly savings plans across UK and US scenarios.",
      keywords: ["Wedding Budget Calculator", "Cost Per Guest", "UK Wedding Budget", "US Wedding Budget"],
    }),
    { "@context": "https://schema.org", "@type": "WebApplication", name: "VowBudget Wedding Calculator", url: `${siteUrl}/`, applicationCategory: "LifestyleApplication", offers: { "@type": "Offer", price: "0", priceCurrency: "GBP" } },
  ],
  body: `<section class="hero"><div class="container">
    <div class="eyebrow">UK (£) &amp; US ($) &bull; Zero-Stress Wedding Planning</div>
    <h1>Smart Wedding Budget &amp; Cost-Per-Guest Calculator</h1>
    <p class="lead">Split any wedding budget across 10 realistic categories, see your exact monthly savings target, and explore ${scenarios.length} tailored UK &amp; US budget guides.</p>
    <div class="btn-row"><a class="btn btn-primary" href="#calculator">Plan Your Budget</a><a class="btn btn-secondary" href="/toolkit/">Ultimate Command Center (£${config.tier1LaunchPriceGbp})</a><a class="btn btn-secondary" href="/downloads/wedding-12-month-countdown.ics" download>Free 12-Mo .ics</a></div>
  </div></section>
  <section class="section"><div class="container">${calcWidget()}</div></section>
  <section class="section" id="budgets" style="padding-top:0;"><div class="container">
    <h2>Browse ${scenarios.length} Wedding Budget &amp; City Breakdowns</h2>
    <input type="search" data-dir-search placeholder="Search budget, guest count or city (e.g. 15k, 100 guest, London)..." style="width:100%;max-width:480px;padding:11px 14px;border:1px solid var(--border-strong);border-radius:var(--radius-sm);margin-bottom:8px;">
    <p data-dir-count style="font-size:0.84rem;color:var(--ink-soft);margin:0 0 16px;"></p>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:14px;">
      ${scenarios.map((s) => `<a class="card" data-dir-card data-search="${esc(s.title + " " + s.group)}" href="/budgets/${s.slug}/" style="padding:16px;display:block;"><div class="mtd-pill" style="margin-bottom:6px;">${esc(s.group)}</div><div style="font-weight:700;color:var(--navy);">${esc(s.title)}</div><div style="font-size:0.8rem;color:var(--ink-soft);">${s.guests} guests &bull; ${s.cur}</div></a>`).join("\n      ")}
    </div>
  </div></section>
  <section class="section" style="padding-top:0;"><div class="container"><div class="card" style="background:linear-gradient(135deg,#0f172a,#1e293b);color:#fff;">
    <h2 style="color:#fff;margin-top:0;">Free 12-Month Wedding Budget &amp; Vendor Deposit Checklist</h2>
    <p style="color:#cbd5e1;margin:0 0 14px;">Keep every deposit, guest RSVP milestone &amp; supplier balance on track — zero spam.</p>
    <form data-lead-form data-action="${esc(config.leadFormAction || "")}" style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">
      <input type="email" name="email" required placeholder="you@example.com" aria-label="Email address" style="flex:1;min-width:220px;padding:10px 12px;border-radius:var(--radius-sm);border:1px solid #475569;">
      <input type="hidden" name="segment" value="Engaged Couple">
      <input type="hidden" name="goal" value="Free 12-Month Wedding Budget & Vendor Deposit Checklist">
      <button type="submit" class="btn btn-primary">Send Free Checklist</button>
    </form>
    <div data-lead-out aria-live="polite" style="display:none;margin-top:10px;font-size:0.9rem;"></div>
  </div></div></section>
  <section class="section" style="background:var(--surface-alt);"><div class="container"><h2>Free Wedding Websites, Stationery &amp; Registries</h2>${affGrid()}${renderAmazonProducts()}</div></section>`,
}), { priority: "1.0", changefreq: "weekly" });

for (const s of scenarios) {
  const sym = s.cur === "USD" ? "$" : "£";
  const sample = calculateWeddingBudget({ totalBudget: s.budget, guests: s.guests });
  reg(`/budgets/${s.slug}/`, layout({
    title: `${s.title} Breakdown (${s.guests} Guests) | ${config.brand}`,
    description: `Complete ${s.title} breakdown for ${s.guests} guests: ~${sym}${Math.round(sample.costPerGuest)}/guest, ${sym}${Math.round(sample.cateringEstimate).toLocaleString()} venue/catering & ${sym}${Math.round(sample.contingencyBuffer).toLocaleString()} safety buffer.`,
    canonicalPath: `/budgets/${s.slug}/`,
    ldBlocks: [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: [{ "@type": "Question", name: `How much per guest is a ${s.title} for ${s.guests} guests?`, acceptedAnswer: { "@type": "Answer", text: `Approximately ${sym}${Math.round(sample.costPerGuest)} per guest across all 10 wedding categories including a 6% contingency buffer.` } }] }],
    body: `<section class="hero hero-compact"><div class="container"><div class="eyebrow">${esc(s.group)} &bull; ${s.guests} Guests</div><h1>${esc(s.title)} Breakdown</h1><p class="lead">Average cost per guest: <strong>${sym}${Math.round(sample.costPerGuest)}</strong>. Customize numbers live below.</p></div></section>
    <section class="section"><div class="container">${calcWidget({ budget: s.budget, guests: s.guests, cur: s.cur, heading: `Customize Your ${s.title}` })}<div style="margin-top:24px;"><h2>Save Time &amp; Money on Invites &amp; Registry</h2>${affGrid()}</div></div></section>`,
  }), { priority: "0.8" });
}

reg("/guest-cost-calculator/", layout({
  title: `Wedding Cost Per Guest Calculator | ${config.brand}`,
  description: "See exactly how cutting or adding 10 wedding guests impacts your venue, catering, bar & stationery budget.",
  canonicalPath: "/guest-cost-calculator/",
  ldBlocks: [{ "@context": "https://schema.org", "@type": "WebApplication", name: "Guest Cost Calculator" }],
  body: `<section class="hero hero-compact"><div class="container"><h1>Wedding Cost-Per-Guest Calculator</h1></div></section><section class="section"><div class="container">${calcWidget()}</div></section>`,
}));

reg("/wedding-planners/", layout({
  title: `White-Label Wedding Budget Kit for Wedding Planners | ${config.brand}`,
  description: "Unlimited-couple white-label Excel budget tracker, vendor payment calendar & timeline kit for independent wedding planners.",
  canonicalPath: "/wedding-planners/",
  ldBlocks: [{
    "@context": "https://schema.org",
    "@type": "Product",
    name: config.tier2Name,
    description: "Unlimited-couple white-label Excel budget tracker, vendor payment calendar & timeline kit for independent wedding planners.",
    image: [`${siteUrl}/assets/og-product.png`],
    sku: "VOWBUDGET-PLANNER-KIT",
    brand: { "@type": "Brand", name: config.brand },
    offers: buildDigitalOffer({
      name: config.tier2Name,
      price: config.tier2LaunchPriceGbp,
      url: config.tier2CheckoutUrl || config.payhipStoreUrl,
      sku: "VOWBUDGET-PLANNER-KIT",
      country: "GB",
    }),
  }],
  body: `<section class="hero hero-compact"><div class="container"><div class="eyebrow">Unlimited-Couple Licence</div><h1>White-Label Kit for Wedding Planners</h1><a class="btn btn-primary" href="${esc(config.tier2CheckoutUrl)}" target="_blank" rel="noopener">Get Planner Kit — £${config.tier2LaunchPriceGbp}</a></div></section>`,
}));

reg("/toolkit/", layout({
  title: `VowBudget Ultimate Wedding Command Center | ${config.brand}`,
  description: "All-in-one Wedding Budget Excel Tracker, Guest List & RSVP Matrix, Seating Chart Sheet & Vendor Payment Log.",
  canonicalPath: "/toolkit/",
  ldBlocks: [{ "@context": "https://schema.org", "@type": "OfferCatalog", name: "VowBudget Digital Kits" }],
  body: `<section class="hero hero-compact"><div class="container"><h1>VowBudget Wedding Command Center</h1></div></section><section class="section"><div class="container"><div class="two-col">
    <div class="card"><div class="mtd-pill">Tier 1 &bull; Couples</div><h2>£${config.tier1LaunchPriceGbp} <span style="font-size:0.9rem;color:var(--ink-soft);text-decoration:line-through;">£${config.tier1PriceGbp}</span></h2><h3>${esc(config.tier1Name)}</h3><ul><li>Master Wedding Budget &amp; Deposit Tracker (.xlsx)</li><li>Guest List, RSVP, Dietary &amp; Table Matrix (.xlsx)</li><li>12-Month Countdown Calendar (.ics)</li><li>Day-of Timeline Template (HTML/PDF)</li></ul><a class="btn btn-primary" href="${esc(config.tier1CheckoutUrl)}" target="_blank" rel="noopener">Get Command Center &rarr;</a></div>
    <div class="card" style="border:2px solid var(--emerald);"><div class="mtd-pill">Tier 2 &bull; Wedding Planners</div><h2>£${config.tier2LaunchPriceGbp} <span style="font-size:0.9rem;color:var(--ink-soft);text-decoration:line-through;">£${config.tier2PriceGbp}</span></h2><h3>${esc(config.tier2Name)}</h3><ul><li>Unlimited-couple white-label licence</li><li>Unbranded Excel &amp; timeline templates</li></ul><a class="btn btn-primary" href="${esc(config.tier2CheckoutUrl)}" target="_blank" rel="noopener">Get Planner Kit &rarr;</a></div>
  </div>${renderAmazonProducts()}</div></section>`,
}), { priority: "0.95", changefreq: "weekly" });

reg("/embed/", layout({
  title: `Free Embeddable Wedding Budget Widget | ${config.brand}`,
  description: "Add our free wedding budget calculator widget to your bridal blog, venue website, or photography portfolio.",
  canonicalPath: "/embed/",
  ldBlocks: [{ "@context": "https://schema.org", "@type": "WebPage", name: "Free Wedding Widget" }],
  body: `<section class="hero hero-compact"><div class="container"><h1>Embed the VowBudget Widget</h1></div></section><section class="section"><div class="container"><div class="card"><button type="button" class="btn btn-primary btn-sm" data-copy-target="ec" style="margin-bottom:10px;">Copy Snippet</button><pre class="code-box" id="ec">&lt;iframe src="${esc(siteUrl)}/embed/widget/" width="100%" height="340" style="border:1px solid #cbd5e1;border-radius:12px;" title="Wedding Budget Calculator" loading="lazy"&gt;&lt;/iframe&gt;&lt;p style="font-size:12px;color:#64748b;"&gt;Powered by &lt;a href="${esc(siteUrl)}/" target="_blank" rel="noopener"&gt;VowBudget&lt;/a&gt;&lt;/p&gt;</pre></div></div></section>`,
}));

writeOut("embed/widget/index.html", `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Wedding Mini Budget</title><meta name="description" content="Embeddable wedding budget calculator widget."><link rel="stylesheet" href="/assets/styles.css"><script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "WebApplication", name: "Wedding Mini Widget" })}</script></head><body style="background:#fff;padding:12px;"><div class="card" data-wedding-calc style="box-shadow:none;padding:14px;"><h2 style="margin:0 0 8px;font-size:1rem;">Quick Wedding Budget Check</h2><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;"><div class="field" style="margin:0;"><label for="wB">Budget</label><input id="wB" type="number" data-field="budget" value="20000" style="width:100%;padding:6px;border:1px solid var(--border-strong);border-radius:6px;"></div><div class="field" style="margin:0;"><label for="wG">Guests</label><input id="wG" type="number" data-field="guests" value="80" style="width:100%;padding:6px;border:1px solid var(--border-strong);border-radius:6px;"></div></div><div style="margin:10px 0;font-size:0.88rem;">Cost/Guest: <strong data-out="perGuest">—</strong> &bull; Save/mo: <strong data-out="moSave">—</strong></div><div style="text-align:right;font-size:0.8rem;"><a href="${esc(siteUrl)}/" target="_blank" rel="noopener">Full Breakdown &rarr;</a></div></div><script type="module" src="/assets/app.js"></script></body></html>`);
sitemap.push({ loc: `${siteUrl}/embed/widget/`, lastmod: config.lastUpdated, changefreq: "monthly", priority: "0.4" });

reg("/partners/", layout({
  title: `Partners, Direct Sponsorships & 40% Affiliates | ${config.brand}`,
  description: "Partner with VowBudget: sponsor UK/US wedding budget pages, license our wedding planner white-label kit, or earn 40% Payhip affiliate commissions.",
  canonicalPath: "/partners/",
  ldBlocks: [{ "@context": "https://schema.org", "@type": "WebPage", name: "VowBudget Partners & Sponsorships", url: `${siteUrl}/partners/` }],
  body: `<section class="hero hero-compact"><div class="container"><div class="eyebrow">Direct Sponsorships &bull; White-Label &bull; 40% Affiliate</div><h1>Partner With ${esc(config.brand)}</h1><p class="lead">Reach engaged UK &amp; US couples actively planning wedding budgets, guest lists, registries &amp; savings timelines.</p></div></section>
  <section class="section"><div class="container"><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:18px;">
    <div class="card"><h3>Direct Venue &amp; Brand Sponsors</h3><p>Feature your registry, stationery, insurance, or venue offer across all ${scenarios.length} wedding budget pages.</p><p style="font-weight:700;color:var(--navy);">From £299/mo &bull; Direct invoice</p>${config.contactEmail ? `<a class="btn btn-primary btn-sm" href="mailto:${esc(config.contactEmail)}?subject=VowBudget%20Sponsorship">Enquire Now &rarr;</a>` : `<a class="btn btn-secondary btn-sm" href="/toolkit/">View Command Center &rarr;</a>`}</div>
    <div class="card"><h3>Wedding Planner White-Label</h3><p>Use our unbranded budget, guest list &amp; timeline templates with unlimited couples under your planning studio name.</p><p style="font-weight:700;color:var(--navy);">£${config.tier2LaunchPriceGbp} one-off &bull; Unlimited couples</p><a class="btn btn-secondary btn-sm" href="/wedding-planners/">View Planner Kit &rarr;</a></div>
    <div class="card"><h3>40% Payhip Affiliate Program</h3><p>Share VowBudget templates (£${config.tier1LaunchPriceGbp}–£${config.tier2LaunchPriceGbp}) on TikTok, Pinterest, YouTube, or Instagram and earn 40% per sale.</p><p style="font-weight:700;color:var(--navy);">£0 to join &bull; Monthly payouts</p><a class="btn btn-primary btn-sm" href="${esc(config.payhipAffiliateUrl || config.payhipStoreUrl)}" target="_blank" rel="noopener">Open Payhip Store &rarr;</a></div>
  </div></div></section>`,
}), { priority: "0.6" });

writeOut("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemap.map((e) => `  <url><loc>${esc(e.loc)}</loc><lastmod>${e.lastmod}</lastmod><changefreq>${e.changefreq}</changefreq><priority>${e.priority}</priority></url>`).join("\n")}\n</urlset>\n`);
const { llmsTxt, llmsFullTxt } = buildGeoFiles({
  config,
  siteUrl,
  summary: "Free UK (£) and US ($) wedding budget allocator, 10-category breakdown, cost-per-guest estimator, and monthly savings planner.",
  tablesMd: [
    "## Typical 10-Category Allocation (£20,000, 80 Guests)",
    "| Category | Allocated Amount | Share |",
    "| :--- | :--- | :--- |",
    ...(calculateWeddingBudget({ totalBudget: 20000, guests: 80, monthsUntilWedding: 12 }).allocations || []).map(
      (c) => `| ${c.label} | £${Math.round(c.amount).toLocaleString("en-GB")} | ${Math.round((c.pct || 0) * 100)}% |`
    ),
  ].join("\n"),
  sections: [
    {
      heading: "Core Tools & Scenarios",
      items: [
        { label: "Wedding Budget Calculator", url: `${siteUrl}/`, desc: "10-category budget breakdown & savings schedule." },
        { label: "Cost-Per-Guest Calculator", url: `${siteUrl}/guest-cost-calculator/`, desc: "Check true marginal cost per extra guest." },
        ...scenarios.slice(0, 8).map((s) => ({
          label: s.title,
          url: `${siteUrl}/budgets/${s.slug}/`,
          desc: `Tailored budget plan: ${s.title}.`,
        })),
      ],
    },
  ],
});
writeOut("llms.txt", llmsTxt);
writeOut("llms-full.txt", llmsFullTxt);
writeOut("robots.txt", `User-agent: *\nAllow: /\nAllow: /llms.txt\nAllow: /llms-full.txt\n\nSitemap: ${siteUrl}/sitemap.xml\n`);
writeOut("_headers", `/*\n  X-Frame-Options: DENY\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n\n/assets/*\n  Cache-Control: public, max-age=604800\n\n/embed/widget/*\n  ! X-Frame-Options\n  Content-Security-Policy: frame-ancestors *\n`);
writeOut(`${config.indexNowKey}.txt`, `${config.indexNowKey}\n`);
console.log(`Built ${sitemap.length} pages into dist/.`);
