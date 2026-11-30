# Campus Explorer

Gamifizierte Campuserkundung — Gestaltung und Evaluation einer standortbasierten App zur Orientierung von Studienanfänger:innen

Prototyp einer gamifizierten, standortbasierten Campus-Tour-App für die
Universität Siegen. Die App ist das Artefakt einer Masterarbeit (Design Science
Research, Wirtschaftsinformatik) und richtet sich an Studienanfänger:innen.

## KI-Unterstützung

Die Implementierung ist KI-unterstützt entstanden.

## Funktionsumfang

- **Karte als Einstieg** (Mapbox): Standort, POI-Details, Suche über Orte und
  Challenges, Filter, mehrere Kartenstile
- **Fußgänger-Navigation** mit Turn-by-turn-Anweisungen über die Mapbox
  Directions API; zuschaltbares simuliertes Gehen für Vorführungen
- **Touren:** Rallyes als Pfad im Einzel- und Gruppenmodus, freie Challenges
  mit Check-in, Quiz, Foto und optionalem Timer
- **AR-Ansicht** (sensorbasiert: Kamerabild, GPS und Kompass): Siggi-Figuren
  finden und fangen, Fotos mit Siggi in einer app-internen Galerie
- **Profil:** Punkte, Level, Abzeichen, Figurensammlung, anpassbarer 3D-Siggi
  mit freischaltbarer Garderobe, Sprache Deutsch/Englisch
- **Siggi als Begleiter** auf der Karte und als Chatbot (Google Gemini, an
  einer kuratierten Wissensbasis ausgerichtet)
- **Service-Finder** für Anlaufstellen und **Notruf**

Karte, Navigation und Touren funktionieren ohne Konto; Punkte, Level und
Profil liegen in einem lokalen Profil auf dem Gerät. Standortdaten werden auf
dem Gerät verarbeitet; einzige Ausnahme ist die Routenanfrage an Mapbox.

## Aufbau

```
src/app/              Routen (expo-router): Tabs Karte, Touren, Profil sowie
                      Challenges, Service-Finder, Notruf, Chatbot, Garderobe
src/modules/<domain>/ Fachmodule: map (+ navigation), ar, challenges, rallyes,
                      profile, siggi, emergency, services, chatbot, fieldlog
src/components/game/  Wiederverwendbare Spiel- und Belohnungsbausteine
src/data/             Inhalte: POIs, Challenges, Rallyes, Services, Siggi-Figuren
                      und -Kosmetik, Wissensbasis des Chatbots
src/i18n/locales/     Übersetzungen (de.json, en.json)
src/constants/        Design-Tokens (theme.ts)
assets/models/        3D-Modell von Siggi (siehe assets/models/README.md)
modules/fused-heading Lokales Expo-Modul: Android-Kompass über den Fused
                      Orientation Provider der Play-Dienste
plugins/              Config-Plugin für die parallele Dev- und Release-App
tools/                Prüfskript für den Feldtest, Blender-Skript für Siggi
```

Reine Logik (z. B. Routenschritte, Projektion, Level, Abzeichen) liegt getrennt
von den Komponenten und ist mit Unit-Tests abgedeckt. Der Zustand jeder Domäne
liegt in einem React-Context-Store, gespeichert über AsyncStorage. Tests
stehen in `__tests__/` neben dem jeweiligen Modul.

## Stack

Expo SDK 57, React Native 0.86, React 19.2, TypeScript, expo-router, i18next,
`@rnmapbox/maps`, `expo-camera`, `expo-location`, React Three Fiber und
`three` auf `expo-gl` (3D-Siggi), AsyncStorage. Tests mit jest-expo und React
Native Testing Library.

## Einrichtung

Die App läuft nur als Development Build oder Release-Build (nicht in Expo Go).
Entwickelt und getestet wurde mit Android (Emulator und Gerät).

Voraussetzungen:

- Node.js 22.18 oder neuer (das Feldtest-Prüfskript importiert TypeScript direkt)
- JDK 17 (nicht 21 oder neuer, wegen der React-Native/Gradle-Toolchain)
- Android SDK mit Platform und Build-Tools 36, `ANDROID_HOME` gesetzt
- Mapbox-Konto mit zwei Tokens:
  - Secret-Token (`sk.…`, Scope `Downloads:Read`) als
    `MAPBOX_DOWNLOADS_TOKEN` in `%USERPROFILE%\.gradle\gradle.properties`
    (ohne ihn schlägt der Android-Build fehl; nicht ins Repo)
  - Public-Token (`pk.…`) in `.env`
- optional ein Google-Gemini-API-Key für den Chatbot

`.env` nach der Vorlage [.env.example](.env.example) anlegen:

| Variable | Zweck |
|---|---|
| `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN` | Mapbox-Public-Token (Pflicht) |
| `EXPO_PUBLIC_MAPBOX_PLAYFUL_STYLE_URL` | eigener Kartenstil; ohne Wert Mapbox-Standardstil |
| `EXPO_PUBLIC_GEMINI_API_KEY` | Chatbot; der Key landet im App-Bundle, daher mit Ausgabenlimit |
| `EXPO_PUBLIC_DEV_FIXED_LOCATION` | nur Dev-Build: fester Standort `lng,lat` statt GPS |
| `EXPO_PUBLIC_FIELD_TEST_STATIONS` | optionales Feldtest-Szenario, siehe unten |

## Starten

```bash
npm install
npm run android           # Dev-App (de.unisiegen.campusexplorer.dev) im Emulator/auf dem Gerät
npx expo start            # Metro für eine bereits installierte Dev-App
npm run android:release   # Release-Build
```

Dev- und Release-App haben verschiedene App-IDs und Namen und lassen sich
deshalb parallel auf einem Gerät installieren (`plugins/with-dev-variant.js`).
Die Dev-App bettet ihr JavaScript-Bundle ein und startet auch ohne Metro.
Hilfen wie der feste Standort sind nur in der Dev-App aktiv.

Nach Änderungen an `app.json` oder an Config-Plugins ist
`npx expo prebuild --clean` nötig. Im Emulator lässt sich der Standort mit
`adb emu geo fix 8.021436 50.873329` auf den Campus Unteres Schloss setzen.

## Tests

```bash
npm test             # Jest-Testsuite
npx tsc --noEmit     # Typecheck
```

## Feldtest-Szenario

Für Begehungen mit echten Geräten lässt sich über
`EXPO_PUBLIC_FIELD_TEST_STATIONS` eine zusätzliche Rallye mit freien
Challenges und Siggi-Figuren an beliebigen Koordinaten anlegen. Format und
Rollen stehen in `.env.example`. Ohne die Variable ist das Szenario aus und
die App zeigt nur die Orte in Siegen. Vor dem Build prüft

```bash
node --no-warnings --env-file=.env tools/field-test-check.mjs
```

die Stationen und ihre Abstände. Während des Szenarios schreibt die App ein
Debug-Log (`src/modules/fieldlog`), das sich in den Einstellungen mit einer
Problemnotiz ergänzen, exportieren und löschen lässt.
