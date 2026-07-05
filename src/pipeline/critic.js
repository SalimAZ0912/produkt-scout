import { ask } from "../services/claude.js";
import { extractJson } from "../utils/json.js";
import { config } from "../config.js";

const SYSTEM = `Du bist das Quality-Gate einer Produkt-Research-Pipeline. Dein Job ist es,
schwache Dossiers auszusortieren, BEVOR sie beim Menschen landen. Du bist streng.
Ein durchgewunkenes schlechtes Produkt kostet echtes Geld in Ad-Tests – ein zu Unrecht
aussortiertes Produkt kostet nichts. Im Zweifel: aussortieren.`;

export async function runCritic(dossiers) {
  const prompt = `Bewerte diese Produkt-Dossiers. Harte Ausschlusskriterien:
- data_confidence unter ${config.minConfidence}
- Margen-Schätzung unter ${config.minMarginPct}%
- Sättigung "hoch" ohne einen klar freien, differenzierenden Ad-Angle
- Zahlen, die intern nicht zusammenpassen (z.B. Marge passt nicht zu Ein-/Verkaufspreis)
- Rechtliche Risiken (Markenware, Zertifizierungspflicht, Health Claims)

Dossiers:
${JSON.stringify(dossiers, null, 2)}

Antworte NUR mit validem JSON:
{
  "verdicts": [
    {
      "name": "Produktname",
      "verdict": "keep",
      "score": 7,
      "reason": "1-2 Sätze Begründung"
    }
  ]
}
verdict ist "keep" oder "reject". score ist 0-10 (Gesamteinschätzung als Testkandidat).`;

  const raw = await ask({
    system: SYSTEM,
    prompt,
    maxTokens: 2048,
    webSearch: false, // reine Plausibilitätsprüfung, keine neue Recherche
  });

  const { verdicts } = extractJson(raw);

  const byName = new Map(verdicts.map((v) => [v.name, v]));
  const kept = [];
  const rejected = [];

  for (const dossier of dossiers) {
    const verdict = byName.get(dossier.name) ?? {
      verdict: "reject",
      score: 0,
      reason: "Kein Urteil vom Kritiker erhalten – sicherheitshalber aussortiert.",
    };
    dossier.critic = verdict;
    (verdict.verdict === "keep" ? kept : rejected).push(dossier);
  }

  kept.sort((a, b) => (b.critic.score ?? 0) - (a.critic.score ?? 0));
  return { kept, rejected };
}
