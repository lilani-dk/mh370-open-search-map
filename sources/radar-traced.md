# MH370 radar track after IGARI: traced from a published figure

Compiled 2026-12-01. Data: `radar-traced.geojson` (WGS84 lon/lat). Used by `src/flight.js` for the flight path from IGARI (17:20:31 UTC) to the last radar point (18:22:12 UTC).

**This line is traced from a published figure, not from the radar data.** Malaysia never published the radar positions. What exists is a picture of them, and this file is a careful reading of that picture. Every feature has `traced: true`.

## Bottom line

- **Figure used:** DSTG, *Bayesian Methods in the Search for MH370* (Davey, Gordon, Holland, Rutten, Williams; Springer 2016, open access CC BY-NC 4.0, doi:10.1007/978-981-10-0379-0), **Fig. 4.1, p.20**: "Primary and secondary radar data available for MH370". It is a Google Earth screenshot with the whole radar track drawn as one white line, from Kuala Lumpur to the 18:22 point.
- **Georeferencing:** fitted on 8 Google Earth town placemarks. The fit error is **1.2 km rms** (0.3-2.4 km per town) and **0.6-3.9 km leave-one-out**. One image pixel is 1.7 km.
- **Independent checks:** these points were not used in the fit. Distances are from the traced line.

| Point | Distance from traced line | Comment |
|---|---|---|
| ACARS 16:46:43, 16:51:43, 16:56:43 (SIR Table 1.9A) | 0.3, 0.2, 0.2 km | climb leg, official positions |
| ACARS 17:01:43, 17:06:43 | **9.6, 8.6 km** | see "Disagreements" |
| IGARI (AIP) | 1.3 km | |
| UGIB Butterworth reading south of Penang, 17:52:27 (not official) | 0.3 km | an independent reading of other radar data |
| UGIB start of the last 10 Butterworth points (not official) | 0.2 km | |
| ABTOK/KADAX/GOLUD mean (ATSB: "over or near") | 1.7 km | |
| Pulau Perak (SIR: "in the area of Pulau Perak" at 18:01:59) | 2.1 km | |
| MEKAR (AIP) | 1.5 km | |
| VAMPI (AIP; SIR: track aligned with N571 from VAMPI) | 4.7 km | |
| End of the drawn line vs the 18:22:12 point we use (10 NM past MEKAR along N571, sources/flight-events.json E32) | **1.2 km** | |

- **Realistic accuracy** of the traced line is about **2-3 km**. In the turn loop just after IGARI it is worse, perhaps 3-5 km. There the drawn line is a loop only a few pixels across, and the line is 1.5-2 px wide.

## Method

1. **Sources**
   - DSTG book: local copy `data/fp-src/dstg.pdf`, sha256 `37554ca5...ced91b2`, PDF page 33 (Fig. 4.1) and page 34 (Fig. 4.2).
   - SIR (Safety Investigation Report MH370/01/2018, 2 July 2018): `https://web.archive.org/web/2018id_/http://mh370.mot.gov.my/MH370SafetyInvestigationReport.pdf`, sha256 `b39fa554...f3ed1f32`.
2. **Image.** The embedded raster of Fig. 4.1 was extracted at its native resolution, 680 x 426 px. Rendering the page larger adds no detail.
3. **Projection.** The figure prints "eye alt 1003.52 km", so the map was modelled as a near-side perspective view from 1003.5 km, followed by an affine transform to pixels.
   - The perspective centre was chosen by grid search: 5.5 N, 100 E.
   - An orthographic (affine only) model fits slightly worse: 1.5 km rms.
4. **Control points.** These are the Google Earth placemark dots of Kota Bharu, Kuala Terengganu, Kuantan, Kuala Lumpur, Ipoh, Sungai Petani, Medan and Malacca.
   - Each dot was found automatically as the weighted centroid of its dark-red centre.
   - Each dot was paired with the city's GeoNames/Google coordinate.
   - Residuals:

| Town | Fit, km | Leave-one-out, km |
|---|---|---|
| Kota Bharu | 2.4 | 3.9 |
| Kuala Terengganu | 1.8 | 2.7 |
| Kuantan | 0.9 | 1.3 |
| Kuala Lumpur | 0.4 | 0.6 |
| Ipoh | 0.8 | 0.9 |
| Sungai Petani | 0.8 | 1.2 |
| Medan | 0.3 | 1.1 |
| Malacca | 1.0 | 2.0 |

5. **Tracing**
   - A hand-placed guide polyline follows the white line, with dense points at the turns.
   - Every 0.5 px along the guide, the line centre is taken as the whiteness-weighted centroid across the line. "White" means a low-saturation pixel with all channels above 150.
   - A second pass runs along the first result with a narrow ±1.5 px window. This keeps the "Sungai Petani" and "Pulau Pinang" labels out.
   - The result is smoothed over ±2 px along the line, which removes the sideways jitter that would otherwise add about 13% to the length. It is then simplified (Douglas-Peucker, 0.2 px).
   - The end of the line is found as the half-intensity point of the line end.
   - Every part was checked on an overlay.
6. **Times.** The figure prints no times, so they are estimated (property `times_utc`, accurate to about ±1-2 min):
   - The line starts at IGARI at 17:20:31 (SIR).
   - Distance along the line comes from integrating the smoothed ground speed of DSTG **Fig. 4.2**. Its blue curve was read from the PDF's vector paths.
   - DSTG (p.20) says the speed dip to ~190 kn during the first turn is a filter artefact. It was bridged linearly from 490 kn (17:18:27) to 539 kn (17:28:17). Without the bridge, every later time is about 40 km "late" along the line.
   - Integration runs up to 18:01:49, the end of the continuous radar data (DSTG p.19). That time lands **6.6 km from Pulau Perak**. The SIR places the aircraft "in the area of Pulau Perak" at 18:01:59.
   - From 18:01:49 to the end of the line at 18:22:12, the time is spread at constant speed. The distance needs **474 kn**, slower than the ~515 kn before. DSTG (p.20) also notes that the 18:22 report is "closer to the penultimate report at 18:02 than the filter speed predicts".
   - Cross-checks:
     - The line's time at the old Penang marker is ~17:51, against 17:52:27.
     - The bend at the Kota Bharu coast falls at ~17:37. SIR Fig. 1.1F, the Kota Bharu terminal radar plot, has a bend labelled 17:36:50.
7. **Time marks.** The `time-mark` points are every 5 minutes, plus 18:01:49, placed with these estimated times.

## What the traced line shows

- **The turn after IGARI.** The aircraft continues north-east past IGARI for about 30 km, then makes a tight loop through north to west and south-west (a left turn). Fig. 4.2 shows the same: track 37° at 17:20, 1° at 17:23, 233° at 17:30. The loop reaches about 7.2 N, 103.8 E at about 17:23-17:24.
- **The crossing.** From the loop it flies south-west to the coast just north of Kota Bharu at ~17:37, with a slight bend there. It then crosses the peninsula on a nearly straight line to the Penang area.
- **Penang.** It passes over the mainland coast just south-east of Penang Island at about 17:50-17:52. It curves to the west 5-7 km south of the island's southern coast, then turns north-west.
- **The Malacca Strait.** From about 99.25 E (~17:58) the line is a great circle to within 0.9 km, at a bearing of about 289.5°. Fig. 4.2 gives a track of about 289-291° here. The straight part includes the 18:02-18:22 radar gap, which Google Earth draws as a straight line between the two plotted points.

## Disagreements and limits

- **ACARS 17:01:43 and 17:06:43** lie 9.6 and 8.6 km west of the drawn climb leg, while the three earlier ACARS positions lie within 0.3 km of it. Either the figure's line (drawn from radar data) or the 3-decimal ACARS positions differ there. The map keeps the official ACARS positions and uses the trace only after IGARI, so this does not affect the drawn path.
- **"10 nm south of Penang Island"** (SIR, 17:52:31) does not fit well. The drawn line passes only about 3-4 NM south of the island's south coast. The UGIB radar reading agrees with the drawn line (0.3 km), not with 10 NM.
- **The 18:22 point** is not changed. The end of the drawn line is 1.2 km from our derived point E32 (10 NM past MEKAR along N571), well inside the trace error. So the figure supports the "10 NM after MEKAR" reading. It does not support the SIR's other statement, "about 195 nm from Butterworth": the line end is ~250 NM from Butterworth.
- **The bearing of the last leg** (~289.5° from the figure, ~289-291° in Fig. 4.2) differs from the SIR's printed 18:22 heading of 285°. A heading is not a track, and the SIR also calls the 18:22 values unreliable. The turn-south window in `src/flight.js` keeps the published 285°, so the drawn path has a 4-5° kink at the 18:22 point.
- **The 17:21:13 "last SSR symbol" point** (3.2 NM past IGARI along M765, direction assumed) is 3.3 km off the traced line. It is no longer drawn as a path vertex. The traced line goes through that area.
- **What this is.** This is one figure's drawing of radar data that DSTG received from Malaysia. It may have been smoothed or joined by Google Earth. It is not the radar plots themselves, and it does not show altitude or the radar gap 18:03-18:15 as a gap.
- **Not used:**
  - SIR Fig. 1.1C (p.9). It is labelled "not to scale" and is pictorial.
  - SIR Fig. 1.1F/1.1G (Kota Bharu and KL terminal radar plots). These have no graticule and only faint coastlines. Fig. 1.1F was used only for the 17:36:50 time check.
  - DSTG Fig. 4.3. It shows the same white track near its end, under the yellow prediction lines.
  - ATSB figures of the same track. These were not traced.

## Old line vs new

The old line joined IGARI, the 3.2 NM point, the ABTOK/KADAX/GOLUD mean, the UGIB Penang points, Pulau Perak, VAMPI, MEKAR and E32 with straight lines (886 km). The traced line is 960 km. Maximum distance of the new line from the old one, by stretch:

| Stretch | Max distance, km |
|---|---|
| Turn loop east of 102.6 E (the old line had no loop) | 29.8 |
| Peninsula crossing | 6.7 |
| Penang (the old line cut the corner south of Penang) | 10.5 |
| Strait to Pulau Perak | 5.2 |
| Pulau Perak to 18:22 | 4.4 |

## Files

- `radar-traced.geojson` has three kinds of feature:
  - `radar-track`: IGARI to 18:22, with `times_utc` per vertex, the fit residuals and the check distances.
  - `check`: the traced climb leg, not used on the map.
  - `time-mark`: points.
- The scripts, figure renders and the archived SIR copy are in `Desktop/Research/research_notes/radar-trace/` (outside this repo, like the AMSA charts):
  - `extract.mjs`: native figure image.
  - `fit.mjs`: georeference.
  - `trace.mjs`: the trace, using `guide.json`.
  - `check.mjs`: checks and the `png/overlay.png` overlay.
  - `vec.mjs`: the Fig. 4.2 vector curves.
  - `times.mjs`: the time scale.
  - `assemble.mjs`: writes the GeoJSON.
  - `render.mjs` and `grid.mjs`: page renders and gridded zooms.
  - Re-run in that folder: `node fit.mjs && node trace.mjs && node check.mjs && node times.mjs && node assemble.mjs`.

**Update 2026-12-01 (owner):** the turn-south window now continues the traced last leg at 289.5 deg (DSTG Fig. 4.2: 289-291 deg) instead of the SIR's printed 285 deg, so the line has no kink at the 18:22 point; the 18:25 log-on dot (where that line crosses arc 1) moved about 4.5 km north.
