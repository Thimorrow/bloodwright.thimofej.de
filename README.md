# bloodwright.thimofej.de

Landingpage für [Bloodwright](https://github.com/Thimorrow/bloodwright). Statische Dateien, kein Build. Jeder Push auf `main` geht über Vercel live.

- `hero.js`: das flüssige Logo (WebGL2)
- `main.js`: Tabs, Balken, aufgezeichnete Agent-Sitzung, Tropfen aus Testergebnissen
- `bench.js`: Messwerte aus `evidence/` im Bloodwright-Repo
- `data.js`: erzeugt, nicht von Hand ändern

```sh
python3 -m http.server 8124                      # ansehen
# Sitzung und Testlauf neu aufnehmen
PW_BROWSER_DIR=~/Projekte/playwright-blood/.reference/browsers python3 tools/record.py ~/Projekte/playwright-blood
node tools/check.mjs                             # Zahlen gegen das öffentliche Repo prüfen
```

Schriften: Geist und Gasoek One, beide unter der OFL (Lizenzen in `fonts/`).
