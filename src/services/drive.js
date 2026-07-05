import { google } from "googleapis";
import { config } from "../config.js";

function getCredentials() {
  const raw = config.googleServiceAccountJson.trim();
  // Erlaubt rohes JSON oder Base64 (Base64 ist bei Railway-Env-Vars robuster)
  const json = raw.startsWith("{")
    ? raw
    : Buffer.from(raw, "base64").toString("utf8");
  return JSON.parse(json);
}

/**
 * Liefert den Auth-Client.
 * Variante A: OAuth als der Nutzer selbst (GOOGLE_OAUTH_*) – nötig für private
 *   Gmail-Konten, weil Service Accounts seit 2025 keinen eigenen Drive-Speicher
 *   mehr haben und in "Meine Ablage" nichts anlegen können (storageQuotaExceeded).
 * Variante B: Service Account (GOOGLE_SERVICE_ACCOUNT_JSON) – funktioniert nur
 *   noch mit Shared Drives (Google Workspace).
 */
async function getAuthClient() {
  const { googleOauthClientId, googleOauthClientSecret, googleOauthRefreshToken } = config;
  if (googleOauthClientId && googleOauthClientSecret && googleOauthRefreshToken) {
    const oauth2 = new google.auth.OAuth2(googleOauthClientId, googleOauthClientSecret);
    oauth2.setCredentials({ refresh_token: googleOauthRefreshToken });
    return oauth2;
  }
  if (config.googleServiceAccountJson) {
    const auth = new google.auth.GoogleAuth({
      credentials: getCredentials(),
      scopes: ["https://www.googleapis.com/auth/drive"],
    });
    return auth.getClient();
  }
  throw new Error(
    "Keine Google-Auth konfiguriert: entweder GOOGLE_OAUTH_CLIENT_ID/SECRET/REFRESH_TOKEN oder GOOGLE_SERVICE_ACCOUNT_JSON setzen (siehe .env.example)."
  );
}

/**
 * Lädt den HTML-Report als natives Google Doc in den Ziel-Ordner hoch.
 * Bei Variante A muss der Ordner dem Nutzer gehören oder für ihn beschreibbar
 * sein; bei Variante B muss er mit der Service-Account-E-Mail geteilt sein.
 */
export async function uploadAsGoogleDoc({ title, html }) {
  const drive = google.drive({ version: "v3", auth: await getAuthClient() });

  const res = await drive.files.create({
    requestBody: {
      name: title,
      mimeType: "application/vnd.google-apps.document", // HTML → Google Doc Konvertierung
      parents: [config.driveFolderId],
    },
    media: {
      mimeType: "text/html",
      body: html,
    },
    fields: "id, webViewLink",
    supportsAllDrives: true,
  });

  return res.data; // { id, webViewLink }
}
