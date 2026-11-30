# Sensitivity of the "what's left" model

Run 2026-11-30 with `node src/sensitivity.js`. One assumption changed at a time from `sources/residual-config.json`.

| Case | Prior removed by the searches | Area holding 50% of what is left | Centre of its largest piece | Area holding 80% |
|---|---|---|---|---|
| Default (as published) | 64% | 3,465 km² | 35.80°S 93.07°E | 21,513 km² |
| Satellite analysis only (no drift, no independent points) | 93% | 16,057 km² | 37.99°S 88.24°E | 42,293 km² |
| Drift (CSIRO) only | 53% | 6,501 km² | 35.89°S 93.06°E | 19,447 km² |
| Without Blelly & Marchand | 75% | 13,458 km² | 35.90°S 93.10°E | 42,532 km² |
| Without the Independent Group point | 59% | 2,423 km² | 35.76°S 93.06°E | 11,167 km² |
| Satellite analysis counts double | 70% | 3,948 km² | 35.79°S 93.08°E | 26,382 km² |
| Wider arc band (sigma 15 NM) | 63% | 3,616 km² | 35.81°S 93.08°E | 23,315 km² |
| 2014-17 detection 80% instead of 95% | 57% | 5,933 km² | 35.82°S 93.05°E | 40,535 km² |
| 2018 detection 95% instead of 80% | 67% | 2,845 km² | 35.76°S 93.06°E | 17,948 km² |
| 2018 detection 50% instead of 80% | 58% | 4,506 km² | 35.79°S 93.05°E | 21,902 km² |
