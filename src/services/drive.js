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
 * Lädt den HTML-Report als natives Google Doc in den Ziel-Ordner hoch.
 * Voraussetzung: Der Ordner ist mit der Service-Account-E-Mail
 * als "Bearbeiter" geteilt (siehe README).
 */
export async function uploadAsGoogleDoc({ title, html }) {
  const auth = new google.auth.GoogleAuth({
    credentials: getCredentials(),
    scopes: ["https://www.googleapis.com/auth/drive"],
  });

  const drive = google.drive({ version: "v3", auth: await auth.getClient() });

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
