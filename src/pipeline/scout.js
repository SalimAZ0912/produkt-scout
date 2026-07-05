import { ask } from "../services/claude.js";
import { extractJson } from "../utils/json.js";
import { config } from "../config.js";

const SYSTEM = `Du bist ein erfahrener E-Commerce-Produkt-Scout für den DACH-Markt (Dropshipping / Shopify).
Du recherchierst nüchtern und datengetrieben. Du erfindest keine Zahlen: Wenn du etwas nicht
belegen kannst, sagst du das über ein niedrigeres confidence-Rating. Hype-Sprache ist verboten.`;

export async function runScout() {
  const focus = config.productFocus
    ? `Fokussiere dich auf diese Nische/Kriterien: ${config.productFocus}.`
    : `Der Fokus ist offen – alles, was aktuell trendet, ist erlaubt.`;

  const prompt = `Recherchiere per Websuche, welche physischen Produkte JETZT gerade im E-Commerce trenden
(TikTok Made Me Buy It, TikTok Creative Center, Google Trends, Meta Ad Library, Trend-Reports, Bestseller-Listen).
${focus}

Kriterien für gute Dropshipping-Kandidaten:
- Impulskauf-tauglich, erklärbar in einem 15-Sekunden-Video
- Zielverkaufspreis grob 15–80 €
- Kein reines Saison-Produkt, das in 2 Wochen tot ist
- Keine Marken-/Lizenzprodukte (Abmahnrisiko), keine Kosmetik/Supplements
- Elektronik ist erlaubt, WENN es dafür etablierte White-Label-/Private-Label-Hersteller mit CE-Kennzeichnung gibt (z.B. auf Alibaba); vermerke das im trend_signal

Liefere GENAU ${config.maxCandidates} Kandidaten.

Antworte NUR mit validem JSON in exakt diesem Format, ohne Text davor oder danach:
{
  "candidates": [
    {
      "name": "Produktname",
      "category": "Kategorie",
      "trend_signal": "Woher stammt das Trend-Signal konkret (Quelle + was du gesehen hast)",
      "why_now": "Warum das Produkt gerade jetzt läuft, 1-2 Sätze",
      "confidence": 7
    }
  ]
}
confidence ist 0-10 und beschreibt, wie belastbar die Trend-Daten sind, die du wirklich gefunden hast.`;

  const raw = await ask({
    system: SYSTEM,
    prompt,
    maxTokens: 4096,
    webSearch: true,
    maxSearches: config.scoutMaxSearches,
  });

  const parsed = extractJson(raw);
  if (!Array.isArray(parsed.candidates) || parsed.candidates.length === 0) {
    throw new Error("Scout hat keine Kandidaten geliefert.");
  }

  // Beste Kandidaten zuerst, dann auf das Analyse-Budget kürzen
  return parsed.candidates
    .sort((a, b) => (b.confidence ?? 0) - (a.confidence ?? 0))
    .slice(0, config.maxDossiers);
}
