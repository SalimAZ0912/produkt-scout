import { mkdir, writeFile } from "node:fs/promises";
import { config } from "./config.js";
import { runScout } from "./pipeline/scout.js";
import { runAnalyst } from "./pipeline/analyst.js";
import { runCritic } from "./pipeline/critic.js";
import { buildReport } from "./utils/report.js";
import { uploadAsGoogleDoc } from "./services/drive.js";
import { usageTracker } from "./services/claude.js";

const log = (msg) => console.log(`[${new Date().toISOString()}] ${msg}`);

async function main() {
  const date = new Date().toLocaleDateString("de-DE", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  // 1. Scout: Kandidaten finden
  log("Scout läuft: Suche Trend-Produkte …");
  const candidates = await runScout();
  log(`Scout fertig: ${candidates.length} Kandidaten → ${candidates.map((c) => c.name).join(", ")}`);

  // 2. Analyst: Dossiers erstellen (sequenziell, um Rate-Limits zu schonen)
  const dossiers = [];
  for (const candidate of candidates) {
    log(`Analyst läuft: ${candidate.name} …`);
    try {
      dossiers.push(await runAnalyst(candidate));
    } catch (err) {
      // Ein kaputter Kandidat darf nicht den ganzen Run killen
      log(`⚠ Analyst-Fehler bei "${candidate.name}": ${err.message} – übersprungen.`);
    }
  }
  if (dossiers.length === 0) throw new Error("Kein einziges Dossier konnte erstellt werden.");

  // 3. Kritiker: Quality-Gate
  log("Kritiker läuft: Quality-Gate …");
  const { kept, rejected } = await runCritic(dossiers);
  log(`Kritiker fertig: ${kept.length} behalten, ${rejected.length} aussortiert.`);

  // 4. Report bauen
  const { markdown, html } = buildReport({ date, kept, rejected });

  // Lokale Kopie für Debugging
  await mkdir("out", { recursive: true });
  const localPath = `out/dossiers-${date.replaceAll(".", "-")}.md`;
  await writeFile(localPath, markdown, "utf8");
  log(`Lokale Kopie: ${localPath}`);

  // 5. Upload nach Google Drive
  if (config.dryRun) {
    log("DRY_RUN aktiv – Drive-Upload übersprungen.");
  } else {
    const doc = await uploadAsGoogleDoc({ title: `Produkt-Dossiers ${date}`, html });
    log(`Google Doc erstellt: ${doc.webViewLink}`);
  }

  // Kostenübersicht (Sonnet 4.6: ~3 $/M Input, ~15 $/M Output, ~10 $/1000 Suchen)
  const cost =
    (usageTracker.inputTokens / 1e6) * 3 +
    (usageTracker.outputTokens / 1e6) * 15 +
    (usageTracker.searches / 1000) * 10;
  log(
    `Verbrauch: ${usageTracker.inputTokens} In-Tokens, ${usageTracker.outputTokens} Out-Tokens, ` +
      `${usageTracker.searches} Websuchen → ca. ${cost.toFixed(2)} $ für diesen Run.`
  );
}

main().catch((err) => {
  console.error("Pipeline fehlgeschlagen:", err);
  process.exit(1);
});
