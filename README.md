# MH370 Open Search Map

[![The MH370 Open Search Map: the flight path, the satellite arcs and fitted routes down to the 7th arc in the southern Indian Ocean](images/social-preview.jpg)](https://lilani-dk.github.io/mh370-open-search-map/)

An open, reproducible map of every underwater search for Malaysia Airlines flight MH370 (2014–2026), set against the 7th arc
and the competing estimates of where the aircraft is. Many maps of the search exist, but as pictures; the coordinates behind
them, the area totals (112,000? 120,000? 128,000 km²?) and how well each part was really searched are hard to find. This repo
publishes them as GeoJSON layers that anyone can download, check and reuse.

**Open the map: https://lilani-dk.github.io/mh370-open-search-map/**

Questions, corrections or data: join the map's [Discord server](https://discord.gg/q5pMdAAwxy), or open an issue.

**Status: work in progress.** Version 0.3: the whole 2014–2017 search, official where Geoscience Australia offers vector
data, traced from its raster layers where it doesn't. The union comes to **120,604 km²**, which matches the ATSB's figure of
"over 120,000 km²" searched. Plus the 7th arc, computed from the published satellite data. The other layers follow (see the
plan below).

## The one rule: every shape says where it came from

Each feature carries `method`, `confidence`, `source`, `source_url` and `fetched` (or `traced_from`) properties:

| `method` | Meaning |
|---|---|
| `official` | Downloaded as vector data from the agency that holds it, unchanged except rounding to ~1 m. |
| `published` | Numbers typed in from an official or published report (ACARS positions, waypoints, estimate points), page cited. |
| `traced` | Digitised from a published figure or raster (the figure and the method are named). Approximate. |
| `derived` | Calculated from published numbers (for example the 7th arc from the satellite timing data). |
| `approximate` | Reconstructed from indirect evidence such as ship tracks. The least certain. |

A layer that only shows the outer boundary of a survey says so (`kind: "extent"`): a boundary is not the area the sonar
actually covered.

## Layers so far

| Layer | What it is | Method | Area |
|---|---|---|---|
| `atsb-2014-2017-deeptow-sss` | Deep-tow side-scan sonar swaths, 2014–2017 search | official | 103,925 km² |
| `atsb-2014-2017-sas-dhj-extent` | Synthetic aperture sonar survey (DHJ): outer boundary only | official (extent) | 46,870 km² |
| `atsb-2014-2017-sas-gophoenix-extent` | Synthetic aperture sonar survey (Go Phoenix): outer boundary only | official (extent) | 82,628 km² |
| `atsb-2017-bathymetry-extent` | Ship-based seabed mapping survey (150 m grid): mapping, not a debris search | official (extent) | 738,907 km² |
| `atsb-2014-2017-auv-sss-traced` | Autonomous underwater vehicle side-scan, mainly gap filling in steep terrain | traced | 17,028 km² |
| `atsb-2014-2017-sas-dhj-traced` | Synthetic aperture sonar (DHJ): what the sonar covered | traced | 3,255 km² |
| `atsb-2014-2017-sas-gophoenix-traced` | Synthetic aperture sonar (Go Phoenix): what the sonar covered | traced | 14,822 km² |
| `atsb-2014-2017-all-coverage` | All of the above sonar coverage, overlaps counted once | derived | **120,604 km²** |
| `atsb-2014-2017-gaps` | Gaps inside the 2014-17 search: seabed bounded by coverage but not covered (uncovered strips up to ~6 km wide, 40 areas of 1 km² or more); method in `src/gaps-2014-2017.js` | derived | 822 km² |
| `arc7` | The 7th arc (00:19:29 UTC): the ATSB reference arc (40,000 ft), the same timing at sea level, and the Independent Group's 2020 arc | derived | line |
| `arc7-band-25nm` | 25 NM either side of the ATSB reference arc, the band the search worked within from late 2016 | derived | band |
| `flight-path`, `flight-events` | The flight: the six ACARS positions (official), then an approximate line through published waypoints and described radar points; 11 callouts grouping 48 sourced events (who tracked the aircraft, when systems went silent) | official / approximate | |
| `handshake-arcs` | Satellite handshake arcs 1 to 6 (18:25 to 00:11 UTC), same model as the 7th arc, aircraft at 35,000 ft | derived | lines |
| `north-paths` | **If it went north** (a thought experiment): steady autopilot routes north that fit only the satellite timing (BTO), ending in southern Kazakhstan at 00:19 UTC. The frequency data (off by 31-75 Hz), radar silence and the debris rule them out. Write-up: sources/north-paths.md | derived | |
| `north-airports` | **If it went north: airports on the way**: airports and strips with a runway of at least 1,830 m (6,000 ft) within 100 km of the northern routes or within gliding range (185 km) of the best route's end of flight, with runway, height and when the route would pass. OurAirports data (public domain), `src/north-airports.js` | derived | |
| `late-turn` | **If it turned south later** (a thought experiment): the aircraft keeps flying north-west along N571 and turns south at 18:40 to 19:40 UTC, fitted to all the other satellite data (18:40 phone-call frequency left out). Turns after about 18:50 stop fitting the timings. Write-up: sources/late-turn.md | derived | |
| `loiter-turn` | **If it circled before turning south** (a thought experiment): the aircraft holds over one spot after radar loss and turns south at 18:50 to 19:40 UTC, fitted to the satellite data. All fit; the longer the hold, the further north the end on the 7th arc (36.7°S to 28.5°S). Write-up: sources/loiter-turn.md | derived | |
| `hold-after` | **If it circled after 19:41** (a thought experiment): the main fit's turn south, then a hold of 15 to 90 minutes after arc 2, fitted to the satellite data. Holds up to 45 minutes fit and end further north on the 7th arc (31.8-35.5°S). Write-up: sources/hold-after.md | derived | |
| `descent` | **The descent after 00:19**: the last two BFOs on the main routes mean about 4,400 then 15,000 ft/min down (0.68 g); such a dive reaches the sea 4-20 NM on, within the 15 NM of the no-pilot simulations. Write-up: sources/descent.md | derived | |
| `ditching` | **If it was ditched**: glide reach after pulling out of the dive (56 / 28 NM from 20,000 / 10,000 ft), the sea there (3.7 m waves, swell from the south-west, 17 kt wind; ERA5), the landing direction along the swell, and Blelly and Marchand's published ditching point. Write-up: sources/ditching.md | derived | |
| `estimates-official`, `-independent`, `-disputed` | Published end-point estimates (ATSB, DSTG, CSIRO; Independent Group 2020, Blelly & Marchand 2023; WSPR and outlier claims), points, arc stretches and zones as published | official / derived / approximate | |
| `debris` | 20 debris items classed confirmed to likely by the Malaysian investigation, 18 of them placed by beach name (no coordinates are published). Item 2 (Daghatane Beach, Mozambique) is only roughly placed near Xai-Xai, with a dashed 50 km circle. The 2 items from Antsiraka beach, Madagascar, are not placed because no source says where that beach is | approximate | |
| `residual-hpd` + `web/residual.png` | **What's left (model):** the estimates on one grid, reduced by how well each cell was searched; contours of the smallest areas holding 50, 80 and 95% | derived (model) | 3,465 / 21,513 / 76,398 km² |
| (no layer) | Seismic check for the impact sound at four open stations: no identifiable signal; a control earthquake is detected clearly. [sources/seismic-test.md](sources/seismic-test.md) | test | |
| `oi-2018-ship` | Where Seabed Constructor moved slowly in 2018 (Global Fishing Watch AIS), for reference next to the official site boxes; includes 30 May-7 June 2018 work at 24.9-25.9°S, after the official end | observed | |
| `oi-ship-live` | The search ship now: ship icon at the last known position and the route over the last 45 days, from Global Fishing Watch AIS (hourly positions, ~4 days behind; while GFW has that service paused, only its recorded events, shown dashed). Positions newer than GFW's come from MH370-CAPTION's public Armada tracking map (hourly AIS, ~90 minutes behind; https://www.mh370-caption.net/index.php/armada-tracking/), read every hour by a GitHub Action | observed | |
| `oi-2025-ship` | Where Ocean Infinity's ships worked in 2025-26, from AIS. Shaded footprint = every hour the ships moved under 5 knots in the search region (MH370-CAPTION's hourly AIS), widened 2.5 km so the total matches the 7,571 km² Malaysia reported: an approximation, not the sonar lines. Dots = Global Fishing Watch slow-movement events (updated daily by a GitHub Action) | observed / approximate | ~7,500 km² |
| `caption-tracks` | The search ships' finished trips hour by hour: Seabed Constructor 2018, ARMADA 78 06 and ARMADA 86 05 2025-26, TAN SUO YI HAO April 2025. Hourly AIS from MH370-CAPTION (https://www.mh370-caption.net/index.php/2025-armada-78-06-paths/), shown with credit, not CC BY | observed | |
| `drift-paths` | For each debris find: the typical path (solid) and 4 alternatives (dashed) of model particles that reached it, from where they left the 7th arc. Model paths, not real tracks (`src/drift-paths.js`) | derived | |
| `drift-arc` | Debris drift fit along the 7th arc from our open model (OSCAR currents, MERRA-2 wind): favours 25.5-32°S like Nesterov (2018), where CSIRO found ~35.6°S. Debris finds only: [sources/drift.md](sources/drift.md) | derived | |
| `steep-patches` | The 40 steep seabed patches inside the 2014-17 search that hold the most of what is left; the ATSB rated complex seabed at 50-90% detection. #1 (34.52°S 93.84°E) matches the known unscanned slope. Our placement of the ATSB lower-detection areas, not their official outlines: [sources/terrain.md](sources/terrain.md) | derived | |
| `vbd-search-ships` | Ship lights seen from space (VIIRS Boat Detection, Earth Observation Group, CC BY 4.0) in the 2025-27 zone during the 2025-26 search windows; the circle (34.1-34.7°S, 94.1-94.9°E) is one lone ship back on 5 nights, probably where Ocean Infinity searched in January 2026, not confirmed. Method and tests: [sources/satellite-tests.md](sources/satellite-tests.md) | observed / derived | |
| `our-suggestion` | **Our suggestion** (Frederik Lilani and Claude): where we would look next, 35.4-36.0°S 92.7-93.4°E, starting at 35.69°S 93.03°E; our assessment, reasoning and caveats in [sources/suggestion.md](sources/suggestion.md) | derived (our assessment) | ~2,800 km² |
| `oi-2018-coverage-traced` | Ocean Infinity 2018: seabed covered by 27 May 2018, traced from the per-site coverage maps of Malaysia's updates #10 and #18, incl. areas outside the boxes; plus the unmapped north end of Site 4 (3,181 km², kind reported-unmapped). Used by the model: [sources/oi-2018-traced.md](sources/oi-2018-traced.md) | traced | 104,097 km² |
| `oi-2018-sites` | Ocean Infinity 2018 search, Sites 1 to 4 as drawn in Malaysia's update of 24 April 2018: the site boxes, not the exact sonar coverage | traced | 108,077 km² |
| `oi-2025-zone` | Ocean Infinity 2025-27: the target zone as described (33-36°S, ±45 NM from the arc), boundary only; no map of the 2025-26 search is published (7,571 km² searched, 7,428.54 km² left to June 2027) | approximate (extent) | 79,934 km² zone |

Rebuild them (Node 18+): `npm install`, then `node src/fetch-official.js`, `node src/trace-coverage.js`,
`node src/union-2014-2017.js`, `node src/seventh-arc.js`, `node src/trace-oi-2018.js` then `node src/trace-oi-2018-coverage.js` (reads the site boxes), `node src/flight.js`, `node src/oi-2025.js`, `node src/gaps-2014-2017.js`, `node src/likely.js`, `node src/slope.js` (before the model: it reads the slope), `node src/residual.js`, `node src/suggestion.js`, `node src/steep-patches.js`, `node src/gfw-track.js` (needs GFW_TOKEN), `node src/vbd-ships.js` (after `node src/fetch-vbd.js`, see the script) then `node src/vbd-images.js`, `node src/debris-images.js` (before `node src/likely.js`) and, for the viewer, `node src/build-web.js`, `node src/terrain.js` (the Globe view's seabed tiles in `web/terrain/`; needs `data/bathy-ga150/bathy150.tif`, see `src/sonar-seabed-check.js`), then `node src/bundle.js` (the "Download all data" ZIP in `web/`). The Updates dialog reads `web/changelog.json`, written by hand (one entry per change worth telling); then `node src/timeline.js` (the timeline page, `timeline/`, from `sources/timeline-milestones.json`, the flight events, debris, estimates and the changelog).

**Tracing method:** the raster layer is fetched as transparent PNG tiles at about 100 m per pixel, every fully opaque pixel
counts as covered, and the outlines are made with marching squares and simplified to ~150 m, so gaps smaller than about
100 m are lost. Only fully opaque pixels count because the synthetic aperture sonar layers also draw faint black lines that
are not sonar coverage (v0.3 fix: before it the two SAS layers came to 3,543 and 15,000 km² and the union to 120,861 km²).

**How the 7th arc is computed:** the satellite timing value (BTO) is the round trip Perth ground station → satellite →
aircraft and back, plus a fixed bias: BTO = 2(|S−G| + |S−A|)/c + bias (Ashton et al. 2015, Eq. 1). With the published bias
(−495,679 µs), ground station position and satellite position (interpolated to 00:19:29), the script finds, for each
latitude, the longitude where an aircraft would give the measured BTO, on the WGS84 ellipsoid at the stated altitude. As a
check it reproduces the Independent Group's published arc point (34.2342°S, 93.7875°E) to within 0.14 km.

**How Ocean Infinity 2018 is traced:** no outline of the 2018 search has been published, so `src/trace-oi-2018.js` traces the
site boxes from Diagram 1 of Malaysia's *MH370 Operational Search Update* of 24 April 2018 (archived copy, checked by
SHA-256). The figure is georeferenced on 60 crossings of its lat/lon grid (RMS 0.7 px, about 1.2 km); the boxes are found
by their outlines and fill colours. Two checks: the 7th arc computed here falls on the arc drawn in the figure, and the
total (108,077 km²) sits between the 106,200 km² reported searched by 27 May and Ocean Infinity's final "over 112,000 km²".
The boxes are what was reported as searched; Ocean Infinity's own 2024 slide shows the real coverage had gaps.

**The flight:** `sources/flight-events.json` holds 48 events with times, what tracked the aircraft, positions where published,
and page references (mainly the Safety Investigation Report of 2 July 2018, the ATSB and Ashton et al. 2015); its notes
(`sources/flight-events-notes.md`) list what is solid, what is derived and where the sources disagree. Malaysia never
published the military radar positions, so the line after IGARI is approximate and says so. Arcs 1 to 6 use the satellite
position and velocity of Ashton et al. Table 4; check: arc 7 from the same code lies within ~2 km of `arc7`.

**What's left (model):** `src/residual.js` with `sources/residual-config.json`. The prior gives one vote to each published
estimate (they are not fully independent: the satellite analyses share the Inmarsat data, and Blelly & Marchand also use the
CSIRO work): the DSTG satellite analysis (the 2015 area 36.1-39.5°S was chosen to cover 85-90% of its pdf; putting the rest
north up to 32.5°S is an assumption; 25 NM wide), the CSIRO drift point (35.6°S 92.8°E, which CSIRO states assuming some
objects in the Pleiades satellite images were debris, with nearby locations within ~50 km east of and parallel to the arc
also possible; modelled here as a round 50 km spread, a simplification), the Independent Group 2020 point and Blelly &
Marchand 2023; WSPR and outlier claims get zero.
Each cell is then reduced by the searches: detection 95% for 2014-17 (the ATSB's figure) and 80% assumed for the 2018 covered seabed
(traced from the weekly coverage maps, [sources/oi-2018-traced.md](sources/oi-2018-traced.md); the site boxes are kept in the config, switched off).
With these defaults the searches have covered 64% of the starting probability, and half of what remains lies in about
3,465 km² at 35.4-36.1°S, 92.7-93.5°E, where the drift and glide estimates overlap. This follows from the choices; change
the config and rerun to see how it moves. The 2025-26 search is not applied because its area is not published.

**How robust is it?** `node src/sensitivity.js` reruns the model with one assumption changed at a time
([sources/sensitivity.md](sources/sensitivity.md)). In 9 of 10 cases the area holding half of what is left centres on
35.8°S 93.1°E; it is driven by the CSIRO drift estimate (drift alone gives the same place), so it inherits that study's
assumptions. With the satellite analysis alone it moves to about 38.0°S 88.2°E.

**The viewer's copies:** `web/lo`, `web/mid` and `web/hi` are lighter copies of the layers for the map (simplified to about
1 km, 200 m and 50 m, leaving out polygons and holes smaller than about two screen pixels at the zoom they are shown at). From
zoom 12 the viewer draws the full data in `layers/`. Use `layers/` for any analysis.

## Plan

1. **2014–2017 search:** done (above), with the gaps inside it derived from the coverage (822 km², about 0.7%). Sonar shadows
   inside swaths are not in the public data.
2. **Ocean Infinity 2018:** done (above), traced from the government figure. The covered seabed is now traced from the per-site coverage maps
   (`src/trace-oi-2018-coverage.js`, [sources/oi-2018-traced.md](sources/oi-2018-traced.md)). Still open: data holes inside the shading, which no published map shows.
3. **Ocean Infinity 2025–2027:** the zone as described is added (`src/oi-2025.js`). Neither the 7,571 km² searched in
   2025–26 nor the 7,428.54 km² left under the contract to June 2027 has been published as a map; they are added if one appears.
4. **The 7th arc:** done (above), derived from the published satellite timing data, with the ±25 NM band.
5. **Where it might be:** done (above). The published estimates as separate layers (the DSTG Bayesian analysis, the First Principles Review
   zone, CSIRO drift results, the Independent Group's 2020 point, debris finds), and the WSPR point with the result of the
   pre-registered test of that method ([lilani-dk/wspr-aircraft-blind-test](https://github.com/lilani-dk/wspr-aircraft-blind-test):
   not supported), weighted zero.
6. **What's left:** done (above). Each estimate on one grid, reduced by how well each area was searched. Detection probabilities are stated
   assumptions you can change.
7. **Web viewer:** `index.html` (Leaflet): layers on and off, click any shape to see its source; six backgrounds (GEBCO, Esri), the GEBCO "measured seabed" overlay, light and dark themes, shareable view links. Live on GitHub Pages (link above). New layers are listed in `layers/index.json`.

Corrections and better sources are welcome as issues.

## The airplane

[The airplane page](https://lilani-dk.github.io/mh370-open-search-map/airplane/) shows 9M-MRO in 3D (turn it, or glide to a side or top view):
the seats by class, the 12 crew by role, the cargo holds with the full cargo list, notes on the engines, the satellite antenna and
the recorders, and where each piece of found debris sat on the aircraft. Its data and sources: [sources/airplane.json](sources/airplane.json),
[sources/airplane.md](sources/airplane.md). Passenger names and seat numbers were never published, so the page shows none.

## Related study

[If MH370 were found](https://github.com/lilani-dk/mh370-if-found): what would be left on the seabed after 12+ years, what state the
flight recorders would be in, 20 clues ranked by how likely they are to survive, and what a find could and could not answer.

## Sources and licences

See [SOURCES.md](SOURCES.md). Code: MIT (`LICENSE`). Map layers: CC BY 4.0 (`LICENSE-DATA.md`); the official layers are
© the Governments of Australia, Malaysia and the People's Republic of China, released under CC BY 4.0 through Geoscience
Australia.
