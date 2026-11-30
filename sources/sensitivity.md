# Sensitivity of the "what's left" model

Run 2026-11-30 with `node src/sensitivity.js`. One assumption changed at a time from `sources/residual-config.json`.

| Case | Prior removed by the searches | Area holding 50% of what is left | Centre of its largest piece | Area holding 80% |
|---|---|---|---|---|
| Default (as published) | 69% | 10,378 km² | 35.79°S 93.18°E | 53,505 km² |
| Satellite analysis only (no drift, no independent points) | 93% | 15,744 km² | 37.97°S 88.30°E | 41,943 km² |
| Drift (CSIRO) only | 60% | 7,117 km² | 35.85°S 93.02°E | 21,752 km² |
| Without Blelly & Marchand | 74% | 23,315 km² | 35.98°S 92.90°E | 75,158 km² |
| Without Nesterov (2018) | 71% | 4,568 km² | 35.84°S 93.04°E | 26,013 km² |
| Without the Independent Group point | 66% | 7,079 km² | 35.88°S 93.03°E | 41,405 km² |
| Satellite analysis counts double | 73% | 11,709 km² | 35.80°S 93.15°E | 61,389 km² |
| Wider arc band (sigma 15 NM) | 68% | 10,774 km² | 35.81°S 93.15°E | 56,416 km² |
| 2014-17 detection 80% instead of 95% | 63% | 15,670 km² | 35.77°S 93.01°E | 75,591 km² |
| 2018 detection 95% instead of 80% | 74% | 7,017 km² | 35.87°S 93.03°E | 36,294 km² |
| 2018 detection 50% instead of 80% | 59% | 14,470 km² | 35.77°S 93.07°E | 56,612 km² |
| Without the 2025-26 ship footprint | 64% | 7,456 km² | 35.82°S 93.05°E | 46,721 km² |
| Terrain: no adjustment (95% everywhere in the 2014-17 coverage) | 69% | 10,250 km² | 35.79°S 93.17°E | 52,877 km² |
| Terrain: steep-seabed detection 50% (ATSB range low end) | 69% | 10,547 km² | 35.80°S 93.16°E | 53,928 km² |
| Terrain: steep-seabed detection 90% (ATSB range high end) | 69% | 10,329 km² | 35.79°S 93.18°E | 53,078 km² |
| Terrain: steep-seabed area doubled (5,020 km2) | 69% | 10,498 km² | 35.80°S 93.17°E | 54,154 km² |
