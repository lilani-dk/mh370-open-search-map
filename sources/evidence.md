# The Evidence tab: all lines of evidence along the 7th arc

The map's **Evidence** tab shows, for every 0.25° of latitude on the 7th arc (20-40°S), how strongly each line of evidence
favours it, and multiplies the factors you switch on. It adds no new data: it puts results that are already in this
repository side by side, so you can see how much each one moves the answer. It is **not an official estimate**, and the
factors are not fully independent (the satellite analyses and the drift studies share assumptions), so read the curve as
where the evidence points, not as a precise probability.

Built by `src/evidence.js` -> `web/evidence.json` (needs `SURVIVE_OUT=data/survive-grid.json node src/residual.js` first).

| Factor | On by default | What it is | Assumption |
|---|---|---|---|
| Satellite data (BTO/BFO analyses) | yes | DSTG, Independent Group 2020, Blelly & Marchand 2023, one vote each (`sources/residual-config.json`) | Same components and weights as the "What's left" model; DSTG counts once (87.5 % south of 36.1°S, 12.5 % to 32.5°S) |
| Debris drift fit (our open model) | yes | Where and when the 17 finds washed up, and that none did in Western Australia (`sources/drift.md`) | Our model's posterior along the arc; tested against 335 drifters, modest skill |
| What the searches covered | yes | The chance a wreck within 25 NM of the arc was missed by every search (2014-17, 2018, 2025-26) | 95 % detection in 2014-17 (lower on the steepest ground), 80 % assumed for 2018 and 2025-26 |
| 2014 aerial search (CSIRO's reading) | no | CSIRO (Griffin et al., Parts III-IV, 2017), with AMSA's own search polygons: "the aerial search effectively ruled out crash sites north of (about) 33°S but ineffectively searched latitudes south of 34°S" | Our translation: 0.2 north of 33°S, rising to 1 at 34°S |
| French satellite objects (if debris) | no | Pléiades 23 March 2014, reachable only from 34.5-36.5°S (`sources/sightings.md`) | An even chance (50 %) that some of the 12 probably man-made objects were debris |
| Underwater sound (weak) | no | Perth Canyon heard nothing where an impact would have reached it (`sources/hydro.md`) | Factor 0.5 there: an assumed 50 % chance it would have been noticed |
| Flaperon barnacle (weak) | no | Share of drift routes to Réunion matching the barnacle's temperatures (`sources/barnacles.md`) | 0.5 + 0.5 x share / best share, per 2.5° band |

With the three default factors, half the combined weight lies between about **33.75°S and 34.5°S** (peak 34.5°S). Every
factor's assumption is shown in the tab next to its switch, with a link to where it comes from. To change a weight, edit
`src/evidence.js` and rebuild.
