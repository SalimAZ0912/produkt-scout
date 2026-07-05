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

### 2. Google Drive (OAuth als dein Konto)

> Hinweis: Der frühere Service-Account-Weg funktioniert nur noch mit Google
> Workspace (Shared Drives). Service Accounts haben seit 2025 keinen eigenen
> Drive-Speicher mehr und können in "Meine Ablage" nichts anlegen.

1. [console.cloud.google.com](https://console.cloud.google.com) → neues Projekt (z.B. `produkt-scout`).
2. **APIs & Dienste → Bibliothek → "Google Drive API" aktivieren.**
3. **Google Auth Platform** konfigurieren (App-Name, External) und dich selbst
   unter **Audience → Test users** eintragen.
4. **Clients → Create client → Desktop app** → Client-ID und Secret in die `.env`
   (`GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`).
5. In Google Drive einen Ordner anlegen und die **Ordner-ID** aus der URL in die
   `.env` (`DRIVE_FOLDER_ID`) kopieren: `drive.google.com/drive/folders/<ORDNER_ID>`.
6. Einmalig den Refresh-Token holen (öffnet den Browser, trägt den Token
   automatisch in die `.env` ein):
   ```bash
   node scripts/get-refresh-token.mjs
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
3. Unter **Variables** eintragen: `ANTHROPIC_API_KEY`, `DRIVE_FOLDER_ID`, `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GOOGLE_OAUTH_REFRESH_TOKEN` sowie gewünschte Tuning-Vars (z.B. `MAX_DOSSIERS`, `SCOUT_MAX_SEARCHES`, `ANALYST_MAX_SEARCHES`).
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
