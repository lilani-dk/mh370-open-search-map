# MH370 2014 surface search: polygons traced from the AMSA charts

Compiled 2026-12-01. Data: `amsa-2014-traced.geojson` (24 features, WGS84 lon/lat). Scripts, chart PDFs, renders and check overlays are in `amsa-charts/`. Builds on `amsa-2014-search-areas.md`.

**All polygons here are traced from raster chart images. They are approximate and are not official AMSA coordinates.** Every feature has `traced: true` and an `accuracy_warning`.

## Bottom line

- **17 of the 42 days have a traced polygon for that day:** 18-24 Mar, 26-31 Mar and 6 Apr. That includes 27 Mar, which has a planned area but no flying. There are also 4 multi-day features: the union of everything searched 18-27 Mar, the union 18 Mar-5 Apr, and two features for ground newly covered on 31 Mar-5 Apr.
- **Georeferencing accuracy is about 1.3-2.2 km.** This is the error at the Perth city dot, which was not used in the fit, and the graticule ticks fit to within 0.5-1.3 km. The tracing itself adds about one chart pixel (3.9 km N-S, about 3.2 km E-W at 35°S) plus line width. **A realistic edge accuracy is about 5 km**, and about 2 km on the two large-scale "sighted objects" charts (64 px/deg).
- **Two checks confirm the method:**
  - The traced areas match the areas AMSA printed in the chart callouts: 18 Mar 71,056 vs "76,000 km²", 19 Mar 303,269 vs "304,000 km²", 20 Mar 52,024 vs "50,000 km²". The 18 Mar planned area traces to 592,827 km², against AMSA's "more than 600,000 km²".
  - On the 23 Mar chart, the Chinese-satellite object dot lands 1.4 km from its press position (44°57'S 90°13'E).
- **The ATSB daily km² (Tables 10-18) matches the *planned* area on the AMSA charts.** From 21 Mar on, the planned area is within ±10% of the ATSB figure on most days: 21 Mar 1.03, 22 Mar 0.90 (box p0322b), 23 Mar 0.92, 26 Mar 1.09, 28 Mar 1.01, 29 Mar 1.00, 30 Mar 1.01 and 6 Apr 1.05. So the ATSB "area" column is most likely the tasked search area, not ground proven covered.
- **Days where the traced area disagrees strongly with ATSB:**
  - **31 Mar:** planned box 261,487 km² vs ATSB 164,087 (ratio 1.59). The ATSB figure may be the part actually flown.
  - **20 Mar:** planned 34,594 (0.51) and searched 52,024 (0.77) vs ATSB 67,827.
  - **22 Mar:** the "22 March Search Area" handout shows only a thin strip, 13,493 km² (0.34). The same day's box on the larger-scale "sighted objects 22 March" chart is 36,352 km² (0.90). That box is the one to use; the strip looks like an earlier or erroneous version.
  - **24 Mar:** 0.84.
  - **18 Mar:** the planned area is the initial 600,000 km² area of interest, so its ratio of 9.0 is expected. The 18 Mar searched area is 1.08.
  - **27 Mar:** a planned area exists, but no air search flew (ATSB area 0).
- **No per-day polygons exist for 1-5 Apr or 7-28 Apr.** The archive has no AMSA daily charts after 31 Mar except 6 Apr, because JACC took over and did not publish charts. For 31 Mar-5 Apr only the multi-day "newly searched" area can be recovered, by differencing the 31 Mar and 6 Apr cumulative charts.

## Method

1. **Sources.** The archived AMSA MH370 timeline (`web.archive.org/web/2014id_/https://www.amsa.gov.au/media/mh370-timeline/index.asp`) links each day's chart handouts.
   - The JPG thumbnails on the page are only 276x193 px, so they are useless for tracing.
   - The 42 handout PDFs plus the three 6 Apr PDFs were downloaded through `web.archive.org/web/2014id_/<url>` into `amsa-charts/pdf*/`.
   - The ATSB 2017 report was downloaded and its Figures 11-19 were rendered (`amsa-charts/atsb/`), but they were not used. Figs 11-13, 16 and 17 are the same AMSA charts at lower resolution, and Fig 19 has no graticule.
2. **Rendering.** Page 1 of each PDF was rendered at 2x with pdf.js and @napi-rs/canvas (`render.mjs`), giving 1683x1192 px. Text items with their pixel positions were dumped for the labels.
3. **References.**
   - Graticule tick marks outside the map frame were detected automatically (`ticks.mjs`, sub-pixel run centres), giving 3 longitude ticks and 1-3 latitude ticks per chart.
   - Lon and lat were fitted as independent linear functions, i.e. a plate carrée transform.
   - On every chart with two or more latitude lines, px/deg is the same in lat and lon (28.3 or 64.2 px/deg), which confirms plate carrée. On charts with one latitude line, the lat scale was set equal to the lon scale.
   - **The Perth city dot is an independent check on every chart.** It is found automatically as the dark blob just left of the "Perth" label, and its error is recorded in `reference_points`.
   - **The 18 Mar "area of interest" chart is Mercator.** Plate carrée put Perth 54 px (about 200 km) off. A Mercator latitude fit with the same scale puts it 1.7 km off, so that chart uses a Mercator transform.
   - On the "22 March Search Area" handout, the Perth dot is the second reference on each axis. Its fit is exactly determined, so it has no independent residual. The scales agree to 0.15%.
4. **Tracing.** This step is semi-automatic (`trace.mjs`, driven by `cfg.json`). Per area:
   - A hand-set bounding box is drawn around the area.
   - Pixels are classified by colour. The filled area is the hatched green/yellow fill, the cyan 21 Mar layer, or the grey "area searched" fill. Ocean (strongly blue), route yellow, white arrows and callout boxes are excluded.
   - Morphological closing bridges the hatch lines and route lines, and opening drops thin labels and arrows. Holes are filled, and components were kept by size or by hand-placed seed points.
   - The outline is then traced by marching squares (d3-contour), simplified by Douglas-Peucker at 1.2-1.5 px, and converted to lon/lat.
   - Every result was checked by eye on an overlay (`amsa-charts/overlays/ov_<id>.png`).
5. **Areas.** Spherical polygon area (R = 6371 km) is compared with the ATSB daily area from `amsa-2014-search-areas.json`. The polygon area agrees with the pixel-count area within 1% on every feature.

### Feature kinds (`kind` property)

- `searched`: the area searched that day. These come from dedicated "Area searched" charts (18, 19, 20 Mar) or from a distinct daily layer on a cumulative chart (21 Mar).
- `planned`: the planned search area for that day.
- `cumulative searched`: the grey union of all searched days up to a date.
- `newly searched (difference)` and `(cumulative, northern clusters)`: the area added between two cumulative charts.

## Per day

ATSB = ATSB 2017 Tables 10-18 daily area. The error column is the georeferencing check (Perth dot) in km.

| Date | Traced? | Feature(s) | Source chart | Error, km | Traced km² | ATSB km² | Ratio |
|---|---|---|---|---|---|---|---|
| 18 Mar | yes, searched + planned | s0318 / p0318 | Day one area searched; area of interest (Mercator) | 1.8 / 1.7 | 71,056 / 592,827 | 65,938 | 1.08 / 8.99 |
| 19 Mar | yes, searched + planned | s0319 / p0319 | d12 area searched; Day Two closeup | 1.8 | 303,269 / 315,839 | 320,855 | 0.95 / 0.98 |
| 20 Mar | yes, searched + planned | s0320 / p0320 | area searched 20 March; d13 handout 2 | 1.8 | 52,024 / 34,594 | 67,827 | 0.77 / 0.51 |
| 21 Mar | yes, searched + planned | s0321 / p0321 | 22 Mar cumulative (cyan layer); 21 Mar closeup | 1.8 | 21,737 / 23,631 | 22,869 | 0.95 / 1.03 |
| 22 Mar | planned only | p0322b (use this) / p0322 | sighted objects 22 Mar (64 px/deg) / 22 Mar handout | 1.4 / n.a. | 36,352 / 13,493 | 40,178 | 0.90 / 0.34 |
| 23 Mar | planned only | p0323 / p0323b | d16 handout 2 / sighted objects 23 Mar | 1.8 / 1.4 | 54,605 / 56,332 | 59,138 | 0.92 / 0.95 |
| 24 Mar | planned only | p0324 | 24 Mar planned closeup | 1.8 | 61,037 | 72,501 | 0.84 |
| 25 Mar | no search (suspended) | none | none | n.a. | n.a. | 0 | n.a. |
| 26 Mar | planned only | p0326 | 26 Mar closeup (3 boxes) | 2.0 | 81,211 | 74,420 | 1.09 |
| 27 Mar | planned, but no search flew | p0327 | 27 Mar closeup | 2.0 | 77,226 | 0 | n.a. |
| 28 Mar | planned only | p0328 | 28 Mar closeup | 1.4 | 301,025 | 298,636 | 1.01 |
| 29 Mar | planned only | p0329 | 29 Mar closeup | 1.4 | 273,587 | 274,705 | 1.00 |
| 30 Mar | planned only | p0330 | 30 Mar closeup | 1.4 | 253,357 | 251,009 | 1.01 |
| 31 Mar | planned only | p0331 | 31 Mar closeup | 1.3 | 261,487 | 164,087 | **1.59** |
| 31 Mar-5 Apr | multi-day only | n0331_0405, n0331_0405_north | 6 Apr cumulative minus 31 Mar cumulative | 1.9 | 277,419 + 329,753 | 1,357,722 (sum of 6 days) | 0.45 (overlap: daily areas re-cover the same ground) |
| 6 Apr | planned only | p0406 | d30 handout 2 (3 boxes) | 1.7 | 226,937 | 216,309 | 1.05 |
| 7-28 Apr | **no** | none | no AMSA/JACC charts archived | n.a. | n.a. | see JSON | n.a. |

Multi-day unions:

- `u0318_0327`: 522,563 km², against a summed ATSB 723,726 for those days (0.72).
- `u0318_0405`: 1,620,013 km², against a summed 2,905,798 (0.56).

Both ratios are below 1 because the daily areas overlap.

## Caveats per feature

- **s0318:** the yellow route lines run along the west edge, and a few pixels there were cut. Slight underestimate.
- **s0321:** the 22 Mar planned hatch covers the west tip of the 21 Mar layer.
- **Why 22-31 Mar have no searched polygon:**
  - On the cumulative charts for 23-27 Mar, the daily layers overlap each other heavily, and the next day's planned hatch is drawn on top. I tried separating them by colour, but it is ambiguous (see `crops/c23zz.png`), so no "searched" polygon was made for 22, 23, 24 or 26 Mar.
  - From 28 Mar on, all searched days are drawn in one grey, and the next day's planned box (nearly opaque) covers most of the previous day's searched area. Differencing those charts would give only slivers, so it was not used for single days.
- **n0331_0405 and n0331_0405_north:** the 6 Apr planned boxes are drawn over the northern clusters and could not be separated, so the northern outline is union(searched, 6 Apr planned). It is likely an overestimate. The central part (n0331_0405) is only the ground not already covered on 18-30 Mar.
- **p0406 and p0331:** white distance arrows cross the boxes and leave small notches in the edges.

## Gaps

- **1-5 Apr and 7-28 Apr have no per-day geometry.** The only further raster sources are:
  - ATSB Fig 17 ("Area searched and planned to 3 April 2014"): a low-resolution copy of an AMSA cumulative chart, with the same grey-union problem.
  - ATSB Fig 15 (drifted areas A-F): no graticule was checked.
  - ATSB Fig 19 (coverage 18 Mar-28 Apr): no graticule, only the coast and the 7th arc.
  - Georeferencing Fig 19 to the coast would give the final 18 Mar-28 Apr union at perhaps ±10-20 km. It was not done.
- **The searched polygons for 22-31 Mar** would need the original AMSA GIS layers, or the CSIRO (Griffin) daily polygons, which were never published.
- **Only one archived version of each chart was used.** The 22 Mar handout and the 22 Mar sighted-objects chart disagree (13,493 vs 36,352 km²), so other days may also have had revised charts.

## Files

- `amsa-2014-traced.geojson`: the result. Properties are `id, date, kind, source_image (archived URL), transform, reference_points, fit_error_km, tick_fit_residual_km, pixel_size_km, traced_area_km2, atsb_area_km2, area_ratio_traced_to_atsb, method, notes`.
- `amsa-charts/pdf/`, `amsa-charts/pdf2/`: the archived chart PDFs. `amsa-charts/png/`: renders plus `*.text.json` label positions. `amsa-charts/thumbs/`: the 276 px JPG thumbnails (not used).
- Scripts:
  - `render.mjs`: PDF to PNG plus labels.
  - `ticks.mjs`: graticule tick detection.
  - `trace.mjs`: masks, contours and transforms (plate carrée and Mercator).
  - `assemble.mjs`: the Perth/Chinese-dot checks and the GeoJSON writer.
  - `crop.mjs`, `montage.mjs`, `px.mjs`, `hist.mjs`: viewing helpers.
  - `renderpages.mjs`, `findfig.mjs`: ATSB figure pages.
- `cfg.json`: every chart's reference ticks and every traced target (bounding box, classifier, morphology, seeds). `traced.json`: the raw trace output.
- Re-run with `node trace.mjs cfg.json traced.json`, then `node assemble.mjs`. The node modules come from `Desktop/Research/mh370-search-map/node_modules`.
