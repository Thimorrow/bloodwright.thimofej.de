# bloodwright.thimofej.de

Landingpage für [Bloodwright](https://github.com/Thimorrow/bloodwright). Statische Dateien, kein Build. Jeder Push auf `main` geht über Vercel live.

- `hero.js`: das flüssige Logo (WebGL2)
- `main.js`: Tabs, Balken, aufgezeichnete Agent-Sitzung, Tropfen aus Testergebnissen
- `bench.js`: Messwerte aus `boat.json` und `evidence/` im Bloodwright-Repo
- `data.js`: erzeugt, nicht von Hand ändern

```sh
python3 -m http.server 8124                      # ansehen
# Sitzung und Testlauf neu aufnehmen
PW_BROWSER_DIR=~/Projekte/playwright-blood/.reference/browsers python3 tools/record.py ~/Projekte/playwright-blood
node tools/check.mjs                             # Zahlen gegen das öffentliche Repo prüfen
```

Schriften: Geist und Gasoek One, beide unter der OFL (Lizenzen in `fonts/`).

Die Chromium-Zeiten in `boat.json` stammen aus zwei getrennten Messreihen vom 27.12.2026. `race.mp4` zeigt den Median des Fortschritts dieser Läufe. Der Browser lädt zunächst nur das Standbild `race.jpg`. Bei Änderungen an den Messwerten auch Video, Standbild und Text im Abschnitt `#race` prüfen.
