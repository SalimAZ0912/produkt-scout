import { marked } from "marked";

function priceRange(range) {
  if (!range) return "k.A.";
  const { min, max, source } = range;
  const span = min === max ? `${min} €` : `${min}–${max} €`;
  return source ? `${span} _(${source})_` : span;
}

function dossierSection(d) {
  return `## ${d.name} — Score ${d.critic?.score ?? "?"}/10

**Kategorie:** ${d.category ?? "k.A."}
**Trend-Signal:** ${d.trend_signal ?? "k.A."}
**Warum jetzt:** ${d.why_now ?? "k.A."}

| | |
|---|---|
| Einkauf | ${priceRange(d.sourcing_price_eur)} |
| Verkauf (Markt) | ${priceRange(d.selling_price_eur)} |
| Marge (geschätzt) | ${d.margin?.pct_estimate ?? "?"} % |
| Sättigung | ${d.competition?.saturation ?? "k.A."} |
| Daten-Konfidenz | ${d.data_confidence ?? "?"}/10 |

**Margen-Rechnung:** ${d.margin?.calculation ?? "k.A."}

**Konkurrenz:** ${d.competition?.summary ?? "k.A."}

**Ad-Angles:**
${(d.ad_angles ?? []).map((a) => `- ${a}`).join("\n") || "- k.A."}

**Risiken:**
${(d.risks ?? []).map((r) => `- ${r}`).join("\n") || "- k.A."}

${
  d.estimated_fields?.length
    ? `**Geschätzt statt belegt:** ${d.estimated_fields.join(", ")}\n\n`
    : ""
}**Urteil des Kritikers:** ${d.critic?.reason ?? "k.A."}

**Quellen:**
${(d.sources ?? []).map((s) => `- ${s}`).join("\n") || "- keine"}
`;
}

export function buildReport({ date, kept, rejected }) {
  const header = `# Produkt-Dossiers · ${date}

**${kept.length} Kandidat(en) haben das Quality-Gate bestanden**, ${rejected.length} wurden aussortiert.
Alle Zahlen sind Recherche-/Schätzwerte – vor einem Ad-Test Einkaufspreis und Versandzeit selbst verifizieren.

---
`;

  const body = kept.length
    ? kept.map(dossierSection).join("\n---\n\n")
    : "_Heute hat kein Kandidat das Quality-Gate bestanden. Besser kein Dossier als ein schlechtes._\n";

  const rejectedSection = rejected.length
    ? `\n---\n\n## Aussortiert\n\n${rejected
        .map((d) => `- **${d.name}** — ${d.critic?.reason ?? "ohne Begründung"}`)
        .join("\n")}\n`
    : "";

  const markdown = header + body + rejectedSection;
  const html = `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"></head><body>${marked.parse(
    markdown
  )}</body></html>`;

  return { markdown, html };
}
