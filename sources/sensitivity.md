# Sensitivity of the "what's left" model

Run 2026-11-30 with `node src/sensitivity.js`. One assumption changed at a time from `sources/residual-config.json`.

| Case | Prior removed by the searches | Area holding 50% of what is left | Centre of its largest piece | Area holding 80% |
|---|---|---|---|---|
| Default (as published) | 64% | 7,456 km² | 35.82°S 93.05°E | 46,721 km² |
| Satellite analysis only (no drift, no independent points) | 93% | 15,788 km² | 37.97°S 88.30°E | 42,279 km² |
| Drift (CSIRO) only | 53% | 6,626 km² | 35.83°S 93.14°E | 19,754 km² |
| Without Blelly & Marchand | 71% | 22,119 km² | 35.94°S 93.12°E | 72,503 km² |
| Without Nesterov (2018) | 64% | 3,522 km² | 35.80°S 93.10°E | 21,991 km² |
| Without the Independent Group point | 60% | 4,741 km² | 35.83°S 93.02°E | 33,923 km² |
| Satellite analysis counts double | 68% | 8,521 km² | 35.84°S 93.04°E | 53,529 km² |
| Wider arc band (sigma 15 NM) | 63% | 7,800 km² | 35.83°S 93.05°E | 49,295 km² |
| 2014-17 detection 80% instead of 95% | 58% | 11,787 km² | 35.83°S 93.05°E | 68,028 km² |
| 2018 detection 95% instead of 80% | 68% | 4,674 km² | 35.83°S 93.10°E | 30,018 km² |
| 2018 detection 50% instead of 80% | 54% | 11,393 km² | 35.75°S 93.03°E | 52,783 km² |
| Terrain: no adjustment (95% everywhere in the 2014-17 coverage) | 64% | 7,402 km² | 35.82°S 93.05°E | 46,184 km² |
| Terrain: steep-seabed detection 50% (ATSB range low end) | 63% | 7,632 km² | 35.86°S 93.04°E | 47,259 km² |
| Terrain: steep-seabed detection 90% (ATSB range high end) | 64% | 7,417 km² | 35.82°S 93.05°E | 46,367 km² |
| Terrain: steep-seabed area doubled (5,020 km2) | 63% | 7,590 km² | 35.82°S 93.05°E | 47,275 km² |
