// Einmaliges Setup-Skript: holt einen Google-OAuth-Refresh-Token für den
// Drive-Upload als Nutzer (Variante A, siehe src/services/drive.js).
//
// Nutzung:
//   1. GOOGLE_OAUTH_CLIENT_ID und GOOGLE_OAUTH_CLIENT_SECRET in .env eintragen
//      (OAuth-Client vom Typ "Desktop-App" aus der Google Cloud Console)
//   2. node scripts/get-refresh-token.mjs
//   3. Browser öffnet sich → mit dem Google-Konto anmelden → zulassen
//   4. Das Skript trägt GOOGLE_OAUTH_REFRESH_TOKEN automatisch in .env ein.
import "dotenv/config";
import http from "node:http";
import { exec } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { google } from "googleapis";

const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;
if (!clientId || !clientSecret) {
  console.error("Bitte erst GOOGLE_OAUTH_CLIENT_ID und GOOGLE_OAUTH_CLIENT_SECRET in .env eintragen.");
  process.exit(1);
}

const PORT = 53682;
const oauth2 = new google.auth.OAuth2(clientId, clientSecret, `http://localhost:${PORT}`);

const authUrl = oauth2.generateAuthUrl({
  access_type: "offline",
  prompt: "consent", // erzwingt einen (neuen) Refresh-Token
  scope: ["https://www.googleapis.com/auth/drive"],
});

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const code = url.searchParams.get("code");
  if (!code) {
    res.writeHead(404).end();
    return;
  }
  try {
    const { tokens } = await oauth2.getToken(code);
    if (!tokens.refresh_token) throw new Error("Kein Refresh-Token erhalten – nochmal ausführen.");
    const envPath = new URL("../.env", import.meta.url).pathname;
    const env = readFileSync(envPath, "utf8")
      .split("\n")
      .filter((l) => !l.startsWith("GOOGLE_OAUTH_REFRESH_TOKEN="));
    env.push(`GOOGLE_OAUTH_REFRESH_TOKEN=${tokens.refresh_token}`, "");
    writeFileSync(envPath, env.join("\n").replace(/\n+$/, "\n"));
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end("<h2>Fertig – Token gespeichert. Dieses Fenster kann geschlossen werden.</h2>");
    console.log("Refresh-Token in .env eingetragen. Setup abgeschlossen.");
  } catch (e) {
    res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Fehler: " + e.message);
    console.error("Fehler beim Token-Tausch:", e.message);
    process.exitCode = 1;
  } finally {
    server.close();
  }
});

server.listen(PORT, () => {
  console.log("Öffne im Browser:\n\n" + authUrl + "\n");
  exec(`open "${authUrl}"`); // macOS: Browser automatisch öffnen
});
