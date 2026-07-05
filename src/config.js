import "dotenv/config";

function required(name) {
  const v = process.env[name];
  if (!v && !process.env.DRY_RUN) {
    throw new Error(`Fehlende Umgebungsvariable: ${name} (siehe .env.example)`);
  }
  return v ?? "";
}

export const config = {
  // Anthropic
  anthropicApiKey: required("ANTHROPIC_API_KEY"),
  model: process.env.MODEL || "claude-sonnet-4-6",

  // Google Drive
  driveFolderId: required("DRIVE_FOLDER_ID"),
  // Variante A (empfohlen für private Gmail-Konten): OAuth als der Nutzer selbst.
  // Hintergrund: Service Accounts haben seit 2025 keinen eigenen Drive-Speicher
  // mehr und können in "Meine Ablage" keine Dateien anlegen (storageQuotaExceeded).
  googleOauthClientId: process.env.GOOGLE_OAUTH_CLIENT_ID || "",
  googleOauthClientSecret: process.env.GOOGLE_OAUTH_CLIENT_SECRET || "",
  googleOauthRefreshToken: process.env.GOOGLE_OAUTH_REFRESH_TOKEN || "",
  // Variante B (nur Workspace mit Shared Drives): Service Account.
  googleServiceAccountJson: process.env.GOOGLE_SERVICE_ACCOUNT_JSON || "",

  // Pipeline-Tuning
  maxCandidates: parseInt(process.env.MAX_CANDIDATES || "6", 10),   // wie viele Kandidaten der Scout liefert
  maxDossiers: parseInt(process.env.MAX_DOSSIERS || "5", 10),       // wie viele davon analysiert werden
  minMarginPct: parseInt(process.env.MIN_MARGIN_PCT || "25", 10),   // Quality-Gate: Mindestmarge in %
  minConfidence: parseInt(process.env.MIN_CONFIDENCE || "5", 10),   // Quality-Gate: Daten-Konfidenz 0-10

  // Websuche-Budget (Kostenkontrolle: jede Suche kostet ~1 Cent)
  scoutMaxSearches: parseInt(process.env.SCOUT_MAX_SEARCHES || "8", 10),
  analystMaxSearches: parseInt(process.env.ANALYST_MAX_SEARCHES || "6", 10),

  // Optionaler Fokus, z.B. "Beauty & Accessoires" oder "Home & Kitchen unter 30€"
  productFocus: process.env.PRODUCT_FOCUS || "",

  // Für lokale Tests: überspringt den Drive-Upload, Report landet nur in ./out
  dryRun: process.env.DRY_RUN === "true",
};
