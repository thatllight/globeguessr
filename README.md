# GlobeGuessr — 360° Open-Source Geo-Guessing Web-App

Eine moderne, performante Geo-Guessing-Web-App mit allen Kernfunktionen von **GeoGuessr** und **OpenGuessr** — **100 % kostenlos ohne Google Maps API**.

## Features

- **100 % Kostenlose APIs & Automatisches Fallback-System:**
  - **Mapillary Graph API v4** (optional via `.env` Token)
  - **Panoramax Federated API** (kostenlos, ohne API-Key)
  - **Kuratiertes Wikimedia-Commons-Fallback-Dataset** (47+ verifizierte Orte in 36+ Ländern) mit automatischer Bild-Validierung (keine Black-Screens)
  - **Leaflet.js** mit kostenlosen CartoDB Voyager, Dark Matter & OpenStreetMap Tiles
  - **Nominatim (OpenStreetMap)** für weltweite Städtesuche (GeoJSON-Polygone) & Reverse Geocoding
- **Spielmodi:**
  - **Standard (Classic):** 5 Runden, max. 5.000 Punkte/Runde (Haversine + exponentielle Skalierung)
  - **Rulesets:** Move, No Move (NM) & NMPZ
  - **Streaks:** Country Streak & City / State Streak
  - **Timed & Blink Mode:** 10s / 30s / 60s oder Blink (1–3 Sekunden Sichtbarkeit)
  - **Explorer Mode:** Interaktive Weltkarte mit Bronze-, Silber-, Gold- & Platin-Medaillen pro Land
- **Karten-Bibliothek & Custom Maps:**
  - Weltkarten (*A Diverse World*, *World*, *Famous Places*, *Rural World*, *Hauptstädte*)
  - 36+ einzelne Länder
  - **Beliebige Stadt suchen** (z. B. Bremen, Tokio, New York, Paris) mit Live-GeoJSON-Grenze
  - **Custom Map Creator** mit teilbarem Map-Code (`GG1-...`)
- **Echtzeit-Multiplayer (Node.js + Socket.io):**
  - 6-stellige Raumcodes & Invite-Links (`?join=CODE`)
  - **Party / Live Challenge**, **Battle Royale (Distance & Countries)** & **Duels (6.000 HP + Damage-Multiplikator ab Runde 5)**
  - Solo- & Team-Modus, Countdown nach 1. Tipp, Lobby-Chat & animierte Emotes
- **UX & Tastaturkürzel:**
  - True-North Kompass, Checkpoint/Flagge (`C`), Zurück zum Startpunkt (`R`), Mini-Map (`M`), Tipp abgeben (`Space`), `W/A/S/D` oder Pfeiltasten
  - Profil, Highscores, Spielverlauf & Medaillen im `localStorage` + JSON Export/Import

## Schnellstart

```bash
# 1. Abhängigkeiten installieren
npm install && npm --prefix client install

# 2. Optional: Mapillary Token in .env eintragen (sonst sofort spielbar im kostenlosen Panoramax/Fallback-Modus)
cp .env.example .env

# 3. Entwicklungsserver (Frontend + Socket.io Backend parallel) starten
npm run dev
```

Für Produktion:
```bash
npm run build
npm start
```
