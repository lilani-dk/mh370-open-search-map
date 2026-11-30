# Sensitivity of the "what's left" model

Run 2026-11-30 with `node src/sensitivity.js`. One assumption changed at a time from `sources/residual-config.json`.

| Case | Prior removed by the searches | Area holding 50% of what is left | Centre of its largest piece | Area holding 80% |
|---|---|---|---|---|
| Default (as published) | 64% | 3,522 km² | 35.80°S 93.10°E | 21,991 km² |
| Satellite analysis only (no drift, no independent points) | 93% | 15,788 km² | 37.97°S 88.30°E | 42,279 km² |
| Drift (CSIRO) only | 53% | 6,626 km² | 35.83°S 93.14°E | 19,754 km² |
| Without Blelly & Marchand | 75% | 13,691 km² | 35.90°S 93.11°E | 43,062 km² |
| Without the Independent Group point | 59% | 2,421 km² | 35.75°S 93.07°E | 11,354 km² |
| Satellite analysis counts double | 70% | 4,038 km² | 35.81°S 93.04°E | 27,005 km² |
| Wider arc band (sigma 15 NM) | 63% | 3,659 km² | 35.80°S 93.07°E | 23,765 km² |
| 2014-17 detection 80% instead of 95% | 57% | 5,933 km² | 35.82°S 93.05°E | 40,535 km² |
| 2018 detection 95% instead of 80% | 67% | 2,871 km² | 35.76°S 93.05°E | 18,449 km² |
| 2018 detection 50% instead of 80% | 58% | 4,557 km² | 35.79°S 93.09°E | 22,306 km² |
| Terrain: no adjustment (95% everywhere in the 2014-17 coverage) | 64% | 3,465 km² | 35.80°S 93.07°E | 21,513 km² |
| Terrain: steep-seabed detection 50% (ATSB range low end) | 64% | 3,611 km² | 35.81°S 93.08°E | 22,591 km² |
| Terrain: steep-seabed detection 90% (ATSB range high end) | 64% | 3,471 km² | 35.80°S 93.07°E | 21,712 km² |
| Terrain: steep-seabed area doubled (5,020 km2) | 64% | 3,576 km² | 35.80°S 93.10°E | 22,440 km² |
