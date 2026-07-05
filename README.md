# Produkt-Scout

Autonomer Agent, der jeden Morgen Trend-Produkte für Dropshipping (DACH-Markt) recherchiert, komplette Dossiers erstellt und sie als Google Doc in deinem Drive-Ordner ablegt.

## Wie es funktioniert

```
Cron (täglich 07:00)
   │
   ▼
┌──────────┐    ┌───────────┐    ┌───────────┐    ┌─────────────┐
│  Scout   │ →  │  Analyst  │ →  │ Kritiker  │ →  │ Google Doc  │
│ Trends   │    │ 1 Dossier │    │ Quality-  │    │ im Drive-   │
│ finden   │    │ pro Prod. │    │ Gate      │    │ Ordner      │
└──────────┘    └───────────┘    └───────────┘    └─────────────┘
 Websuche        Websuche         keine Suche
```

- **Scout** sucht per Claude-Websuche nach aktuellen Trend-Produkten (TikTok, Google Trends, Ad Librarys) und liefert Kandidaten.
- **Analyst** erstellt pro Kandidat ein Dossier: Einkaufspreis (CJ/AliExpress), Marktpreise im DACH-Raum, Margen-Rechnung, Konkurrenz, Ad-Angles, Risiken, Quellen.
- **Kritiker** ist das Quality-Gate: Dossiers mit dünner Datenlage, zu wenig Marge oder gesättigtem Markt fliegen raus. Lieber kein Dossier als ein schlechtes.
- Das Ergebnis landet als **Google Doc** (`Produkt-Dossiers TT.MM.JJJJ`) in deinem Ordner, inkl. Liste der aussortierten Produkte mit Begründung.

Wichtig fürs Erwartungsmanagement: Alle Zahlen sind Recherche-/Schätzwerte. Der Report markiert, welche Felder geschätzt statt belegt sind. Vor einem echten Ad-Test immer Einkaufspreis und Lieferzeit selbst gegenprüfen.

## Setup

### 1. Anthropic API-Key

1. [console.anthropic.com](https://console.anthropic.com) → API Keys → Key erstellen.
2. In den Organisations-Settings der Console die **Websuche aktivieren** (ohne das schlägt der Scout fehl).

### 2. Google Drive Service Account

1. [console.cloud.google.com](https://console.cloud.google.com) → neues Projekt (z.B. `produkt-scout`).
2. **APIs & Dienste → Bibliothek → "Google Drive API" aktivieren.**
3. **IAM & Verwaltung → Dienstkonten → Dienstkonto erstellen** (Name egal, keine Rollen nötig).
4. Im Dienstkonto: **Schlüssel → Schlüssel hinzufügen → JSON** → Datei herunterladen.
5. In Google Drive einen Ordner anlegen (z.B. `Produkt-Dossiers`) und ihn mit der **E-Mail-Adresse des Dienstkontos** (steht im JSON unter `client_email`) als **Bearbeiter** teilen.
6. Die **Ordner-ID** aus der URL kopieren: `drive.google.com/drive/folders/<ORDNER_ID>`.
7. Den JSON-Key als Base64 kodieren (robuster für Env-Vars):
   ```bash
   base64 -w0 service-account.json      # Linux
   base64 -i service-account.json      # macOS
   ```

### 3. Lokal testen

```bash
npm install
cp .env.example .env    # Werte eintragen
npm start               # kompletter Run inkl. Drive-Upload
npm run dry-run         # Run ohne Drive-Upload, Report landet in ./out
```

Ein Run dauert je nach Recherche-Tiefe 3–10 Minuten.

### 4. Auf Railway deployen

1. Repo zu GitHub pushen.
2. [railway.app](https://railway.app) → New Project → Deploy from GitHub Repo.
3. Unter **Variables** eintragen: `ANTHROPIC_API_KEY`, `DRIVE_FOLDER_ID`, `GOOGLE_SERVICE_ACCOUNT_JSON` (den Base64-String).
4. Der Cron-Schedule kommt aus der `railway.json`: `0 5 * * *` = **05:00 UTC = 07:00 deutscher Sommerzeit** (im Winter 06:00 – bei Bedarf im Railway-Dashboard unter Settings → Cron Schedule anpassen).
5. Deployen. Der Service läuft einmal durch, lädt das Doc hoch und beendet sich – bis zum nächsten Cron-Trigger.

Logs (inkl. Kostenübersicht pro Run) siehst du im Railway-Dashboard unter Deployments.

## Kosten (Richtwerte)

| Posten | pro Run | pro Monat (30 Runs) |
|---|---|---|
| Websuchen (~30–40 Stück à ~0,01 $) | ~0,35 $ | ~10 $ |
| Tokens (Sonnet 4.6) | ~0,15–0,40 $ | ~5–12 $ |
| Railway (Hobby-Plan, Cron-Job) | – | ~5 $ |

**Gesamt: grob 20–25 €/Monat.** Die exakten Kosten pro Run stehen am Ende jedes Logs. Größter Hebel: `SCOUT_MAX_SEARCHES` / `ANALYST_MAX_SEARCHES` runterdrehen oder `MODEL=claude-haiku-4-5-20251001` setzen (deutlich günstiger, etwas schwächere Analyse).

## Tuning

Alles über Env-Vars, siehe `.env.example`:

- `PRODUCT_FOCUS` – Freitext-Nische, z.B. `"Beauty & Accessoires unter 50€"`. Leer = offen, alles was trendet.
- `MAX_DOSSIERS` – wie viele Produkte pro Tag voll analysiert werden (Default 5). Direkt proportional zu den Kosten.
- `MIN_MARGIN_PCT` / `MIN_CONFIDENCE` – wie streng das Quality-Gate ist. Wenn zu oft "kein Kandidat hat bestanden" kommt, hier lockern.

## Bekannte Grenzen (ehrlich)

- **Trend-Daten sind soft.** Der Scout sieht nur, was öffentlich auffindbar ist – kein direkter TikTok-Creative-Center-Zugriff. Confidence-Scores ernst nehmen.
- **Preise können veraltet oder falsch sein.** CJ-/AliExpress-Preise ändern sich täglich; das Gate filtert Unplausibles, garantiert aber nichts.
- **Gleiche Produkte können an mehreren Tagen auftauchen**, wenn sie weiter trenden. Dedupe über Tage hinweg wäre ein sinnvolles v2-Feature (z.B. via kleiner SQLite/Postgres-Historie – Railway-Postgres hast du ja eh schon im Einsatz).
