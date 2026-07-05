import { ask } from "../services/claude.js";
import { extractJson } from "../utils/json.js";
import { config } from "../config.js";

const SYSTEM = `Du bist ein E-Commerce-Analyst für den DACH-Markt (Dropshipping via Shopify, Sourcing über CJ Dropshipping / AliExpress, Traffic über Meta Ads + TikTok organisch).
Du arbeitest mit echten Rechercheergebnissen. Zahlen, die du nicht finden konntest, schätzt du KONSERVATIV
und markierst sie als Schätzung. Du bist eher der Typ, der ein Produkt zerreißt, als einer, der es schönredet.`;

export async function runAnalyst(candidate) {
  const prompt = `Erstelle per Websuche ein Produkt-Dossier für diesen Kandidaten:

Produkt: ${candidate.name}
Kategorie: ${candidate.category}
Trend-Signal: ${candidate.trend_signal}

Recherchiere konkret:
1. Einkaufspreis: Was kostet das Produkt bei CJ Dropshipping / AliExpress inkl. Versand nach Deutschland (Spanne)?
2. Verkaufspreis: Was verlangen Shops, die es aktuell im DACH-Raum verkaufen?
3. Konkurrenz: Wer verkauft es bereits (Shops, Amazon, TikTok Shop)? Wie gesättigt wirkt der Markt?
4. Werbewinkel: Welche Ad-Angles laufen bereits, welche sind noch frei?

Rechne die Marge realistisch: Verkaufspreis − Einkauf − Versand − ca. 30% Werbekostenanteil − Payment-Gebühren.

Antworte NUR mit validem JSON in exakt diesem Format:
{
  "name": "${candidate.name}",
  "sourcing_price_eur": { "min": 0, "max": 0, "source": "wo gefunden" },
  "selling_price_eur": { "min": 0, "max": 0, "source": "wo gefunden" },
  "margin": { "pct_estimate": 0, "calculation": "kurze nachvollziehbare Rechnung" },
  "competition": { "summary": "1-3 Sätze", "saturation": "niedrig|mittel|hoch" },
  "ad_angles": ["Angle 1", "Angle 2", "Angle 3"],
  "risks": ["Risiko 1", "Risiko 2"],
  "sources": ["URL 1", "URL 2"],
  "data_confidence": 6,
  "estimated_fields": ["Liste der Felder, die geschätzt statt belegt sind"]
}
data_confidence ist 0-10: Wie viele der Zahlen basieren auf echten Fundstellen statt auf Schätzung?`;

  const raw = await ask({
    system: SYSTEM,
    prompt,
    maxTokens: 4096,
    webSearch: true,
    maxSearches: config.analystMaxSearches,
  });

  const dossier = extractJson(raw);
  // Trend-Kontext aus dem Scout-Schritt mitnehmen
  dossier.category = candidate.category;
  dossier.trend_signal = candidate.trend_signal;
  dossier.why_now = candidate.why_now;
  return dossier;
}
