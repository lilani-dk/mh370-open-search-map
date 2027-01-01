# Automated anomaly re-scan of the public MH370 sonar mosaics

*Frederik Lilani and Claude, 1 December 2026. Script: `src/sonar-scan.js` (pilot and full run). Data inventory:
`sources/sonar-inventory.md`. Full-run results: `sources/sonar-scan.json`; hand triage of the top 40:
`sources/sonar-scan-triage.json`; map layer draft `data/sonar-scan-layer-draft.geojson` (built into
`layers/sonar-scan.geojson` by `src/sonar-scan-layer.js`, not yet on the map). Crops: `data/sonar-scan/`.*

## In short

As far as we know, nobody had run an automated search for anomalous objects on Geoscience Australia's public sonar
imagery of the 2014-17 search; GA's 2022 review was a visual, expert review of about 4,900 km² of the **full-resolution**
data. We ran a simple, documented detector over **all of the public 5 m mosaics: 104,000 km² of deep-tow side-scan, 16,000
km² of AUV side-scan and 17,800 km² of synthetic aperture sonar**, calibrated on the two shipwrecks the search found.

- It finds both wrecks, but ranks them about 3,600th and 3,850th of 4,341 flags: **a ranked list does not put real
  objects first.**
- It flags 0.02-0.06 features per km². **By eye, the top 40 are rocks and knolls (19), spots the AUV already imaged in
  2015-17 (10), and 11 isolated strong echoes that a 5 m picture cannot explain (at 9 sites).** "Unexplained" means only
  that: not "possible aircraft". One of them, #33, sits at the far-range edge of a single deep-tow line, a band the
  2014-17 search did not rely on to find contacts (see "Flag #33").
- **None of the top 40 is within 2 km of the search's own 43 published Class 1/2 contacts**, and the 5 m scan picks up
  only about one in six of those contacts (`sources/sonar-contacts.md`).
- **Near our route-fit end (7th arc, 37.5-39.5°S) the flag rate is lower than elsewhere**, not higher: no cluster.
- **Nothing flagged looks like an aircraft debris field.** A 5 m mosaic cannot show, or rule out, the small pieces an
  aircraft breaks into; every flag needs expert review of the full-resolution data.

## Data

- GA's "MH370 Phase 2 5 m resolution sonar images" (ga/120969, CC BY 4.0, Governments of Australia, Malaysia and the PRC,
  2018): four Cloud-Optimised GeoTIFFs streamed out of the 5.7 GB AusSeabed zip (`node src/sonar-scan.js fetch`; 5.74 GB
  downloaded, 5.87 GB on disk in `data/sonar-raw/`, git-ignored). **In the 8-bit side-scan mosaics low values are strong
  echoes**; the script converts everything to echo strength first (`sources/sonar-inventory.md`).
- Slope: ETOPO 2022 15" (about 450 m) from `src/slope.js`.
- Positive controls (WA Museum Report 322): **IOS-001** 37°40'18"S 89°23'05"E, wooden sailing ship, debris "scattered
  over a wide area"; **IOS-002** 37°53'28"S 88°59'14"E, iron sailing ship, 75 m, upright.
- Nothing was downloaded for the full run; the total stays at about 5.9 GB.

## Method (per 0.1° x 0.1° tile, about 9 x 11 km; unchanged from the pilot)

1. **Normalise.** Echo strength minus a local mean, divided by a local standard deviation, both from a 41 x 41 pixel
   (about 200 m) box that ignores no-data; a second pass leaves out pixels more than 2.5 sd from the first-pass mean so a
   target does not raise its own background. This removes the range/gain banding and most swath-to-swath level jumps.
2. **Compact targets.** Connected strong-echo pixels (seed z ≥ 4.5, grown over z ≥ 2.5), largest size 3-100 m (one-pixel
   targets need z ≥ 7); over 60 m is marked "large".
3. **Acoustic shadow.** Weak echoes (z ≤ -1 in at least 40%) in a 30 m strip beyond the target on either across-track
   side (track direction from the tile's stripe orientation).
4. **Patches.** Raised mean echo over 45 m against a 600 m background, 60-600 m long, aspect ≤ 3 (what a debris field
   looks like at 5 m).
5. **Context.** Clutter (strong targets 100-250 m away), texture, ETOPO slope, and AUV coverage at the spot.
6. **Score** (formula in the script) and **flag threshold 12**: the lowest score at which both controls are flagged.

## Full run

All 0.1° tiles holding data in any of the four mosaics (found from each mosaic's coarsest overview): **1,445 tiles,
2,202 tile-sonar scans, 43 minutes** on this PC.

| Sonar | km² scanned | Flags (score ≥ 12) | per km² ≥ 12 | ≥ 15 | ≥ 20 | ≥ 25 |
|---|---|---|---|---|---|---|
| Deep-tow side-scan | 103,914 | 3,161 | 0.030 | 0.012 | 0.0032 | 0.0008 |
| AUV side-scan | 16,161 | 909 | 0.056 | 0.023 | 0.0055 | 0.0009 |
| Go Phoenix SAS | 14,626 | 261 | 0.018 | 0.005 | 0.0004 | 0 |
| DHJ SAS | 3,165 | 10 | 0.003 | 0.0006 | 0 | 0 |
| **All** | 137,866 (sonars overlap) | **4,341** | | | | |

505 of the 1,445 tiles have no flag.

**Deep-tow, by AUV coverage and by area** (flags per km², score ≥ 12; ≥ 15 in brackets):

| Deep-tow area | km² | Inside AUV coverage | Outside AUV coverage | All |
|---|---|---|---|---|
| Route-fit end (within 15 km of the 7th arc, 37.5-39.5°S) | 11,088 | 0.040 (0.013) | **0.017 (0.005)** | 0.024 |
| Rest of the search | 92,826 | 0.058 (0.021) | 0.028 (0.011) | 0.031 |
| All | 103,914 | 0.054 (0.019) | 0.027 (0.010) | 0.030 |
| Random negative tiles (24 tiles, gentle seabed) | 2,182 | | | 0.021 (0.008) |

- **Flags are twice as dense inside AUV coverage.** The 2015-17 search sent the AUV to steep, rough ground and to
  contacts, so this is expected, and those spots were imaged at high resolution.
- **The route-fit end is quieter than the rest** (0.017 per km² outside AUV coverage against 0.028), and below the
  random negative tiles. Whatever is flagged there is ordinary background.
- **Synthetic aperture sonar flags least**, but it has no control, so its scores are uncalibrated.
- In AUV tiles the "AUV coverage" split is trivial (the AUV mosaic is all AUV).

### Controls and false alarms

| Control | Found as (deep-tow) | Score | Rank among all candidates |
|---|---|---|---|
| IOS-002, 75 m iron ship | an 88 m strong echo, 0.03 km from the published position | 12.55 | about 3,600th |
| IOS-001, scattered wooden wreck | a 260 x 160 m raised-echo patch with 3 strong targets, 0.12 km away | 12.36 | about 3,850th |

- **2 of 2 in deep-tow, 0 of 2 in the AUV mosaic** at the threshold (the AUV mosaic misses the ship among its line
  jumps). The threshold was set from these two, so this is a calibration, not an independent test, and both wrecks are
  far bigger than aircraft pieces.
- **False alarms** on 24 random background tiles (2,182 km² of deep-tow): 0.021 per km² at score ≥ 12, 0.008 at ≥ 15,
  0.002 at ≥ 20. For scale, the ATSB fact sheet (2016) counts over 400 category-3, over 20 category-2 and two category-1
  contacts for the whole search: of the order of 0.004 per km² over about 120,000 km².

### Triage of the top 40 (by eye)

Ranks are from the top list in `sources/sonar-scan.json`; the same object seen twice within 100 m (e.g. in AUV and
deep-tow) is listed once. Each flag was looked at in a 1 km crop and a 3 km context crop. The triage was done by eye, by
non-experts, and is strict:

| Label | Count | Ranks |
|---|---|---|
| rock/geology | 19 | 2, 5, 7, 11, 12, 13, 19, 20, 22, 23, 24, 25, 26, 29, 31, 34, 35, 38, 40 |
| inside AUV coverage (probably already logged) | 10 | 3, 6, 8, 9, 14, 16, 21, 27, 37, 39 |
| mosaic artefact | 0 | (#33 was here until the correction below) |
| known wreck | 0 | (the two wrecks rank about 3,600th and 3,850th) |
| unexplained | 11 | 1, 4, 10, 15, 17, 18, 28, 30, 32, **33**, 36 |

**Correction (2026-12-01).** #33 was first labelled "mosaic artefact: bright blob right at the end of a swath". That
reading was wrong. The echo is not at a line end but at the **far-range edge** of the outermost deep-tow line there,
about 1 km from the towfish, with no overlapping line. It is now "unexplained" (see "Flag #33" below and the research note
"MH370 sonar flag 33").

Notes:

- #16 sits at the centre of a star-shaped AUV pattern, the shape the search used to investigate a contact: the search
  saw it.
- Two random negative tiles reach the top 40 (#7, #19), both geology: the score does not separate objects from rocks.
- **None of the top 40 lies in the route-fit end.** The highest-scoring flags there are #43 (rock outcrop field, inside
  AUV coverage) and **#47, 37.517°S 89.342°E**: an isolated 31 m echo with a shadow on smooth sediment, no AUV coverage,
  17.5 km N of the IOS-001 wreck (the pilot's #9).

**The "unexplained" ones**, isolated strong echoes (9 sites; positions in the layer):

| Ranks | Position | Size | Note |
|---|---|---|---|
| 1, 17 | 35.445°S 92.164°E | 67 m and 45 m, 340 m apart | strongest score of the run; shadow on #1 |
| 4 | 35.634°S 91.513°E | 40 m | shadow; nothing similar nearby |
| 10 | 37.013°S 89.504°E | 52 m | between swath seams |
| 15 | 35.727°S 92.066°E | 45 m | ~200 m from a seam |
| 18 | 35.136°S 92.286°E | 34 m | shadow; near a swath edge |
| 28 | 35.415°S 93.167°E | 67 m | outcrops 1 km away |
| 30, 36 | 36.389°S 90.181°E | 37 m and 45 m, 390 m apart | shadows; outcrops 1 km east |
| 32 | 34.767°S 93.302°E | 41 m | shadow; near the data edge |
| 33 | 34.357°S 93.317°E | 87 m | far-range edge of the outermost line; see below |

All are deep-tow only, outside AUV coverage, 34-87 m across in the mosaic, and none is within 2 km of an official
Class 1/2 contact (nearest 2.98 km). At 5 m a small knoll or a rock block with its shadow looks exactly like this (compare
#7 and #12). They are the places where a look at the full-resolution line and at the original search's Class 3 contact
list (not public) would settle what they are. All but #10 lie at 34.4-36.4°S, north of our route-fit end; that is where
most of the deep-tow coverage is, so it says nothing about where MH370 is.

### Flag #33 (34.357°S 93.317°E)

**Where it sits** (measured in the 5 m mosaic with `src/sonar-seabed-check.js`; history in the research note "MH370
sonar flag 33"):
- The line runs 46°/226° (NE-SW, parallel to the arc). The towfish was to the SE and the sonar looked NW (316°).
- The echo is **65 m from the line's far-range (NW) edge**, about 1 km from the towfish track. There is no overlapping
  line and no data beyond the edge. The line's NE end is about 3 km away.
- The ATSB relied only on the first 1,000 m of range for contact detection (Operational Search report 2017, pp. 55, 61,
  90), so this band may never have been assessed.
- A raised object's shadow would fall beyond the edge, into the no-data area, so **the missing shadow means nothing here**.
- It is 17 km NW of the 7th arc, on the edge of the 2014-17 coverage. The nearest official Class 1/2 contact
  (FE0194) is 61.7 km away. The nearest AUV coverage is 16 km away and the nearest Go Phoenix SAS coverage 13 km.

**Free seabed check** (Geoscience Australia's Phase 1 ship multibeam, CC BY 4.0; `data/sonar-scan/seabed-flag33.json`):
- **Depth 4,429 m** (GA 150 m bathymetry, cells about 124 m on the ground). The slope is **1.7°** with downslope
  towards 330°, i.e. dipping *away* from the sonar (angle to the towfish direction 166°; tilt towards the sonar -1.6°).
  The relief within 2 km is 195 m (abyssal hills).
  - At this scale the seabed does not face the sonar, so a large sonar-facing slope does not explain the echo.
  - A knoll or outcrop smaller than about 150-300 m would not show in this grid.
- **30 m multibeam backscatter:** 1,681 points sampled at 75 m spacing over 3 x 3 km. At the spot it is **-30.6 dB**,
  against **-28.5 ± 4.6 dB** around it (z -0.45). The brightest value within 150 m is -23.0 dB (z +1.2), and the 95th
  percentile of the area is -20.0 dB. **There is no bright patch at the spot.** The brighter ground forms NE-SW
  abyssal-hill lineations about 700 m away (`data/sonar-scan/seabed-flag33.png`).
  - From a ship at 4.4 km depth the true footprint is about 70-150 m, so an 87 m object would be smeared and could
    easily not show. The absence of a bright patch does not argue either way about a small object; it only rules out a
    large reflective area.
- **Summary:** the coarse public data shows ordinary, gently sloping abyssal seabed with no bright patch, so it does not
  explain the echo, and it cannot test it either. The full-resolution line and the Class 3 contact list remain the only
  ways to settle it.

## Comparison with the search's own contacts

GA publishes the 2014-17 search's **43 Class 1 and Class 2 contacts** (2 Class 1, 41 Class 2; the 618 Class 3 are not
public). We put them in `layers/sonar-contacts-2014-17.geojson`; see `sources/sonar-contacts.md`.

- **Both controls are in the list, 0.04 km from the WA Museum positions:** IOS-001 = FE0019 (Class 1; the analyst's
  remark was "probably outcropping rocks") and IOS-002 = HH0009 (Class 2).
- **None of our 40 triaged flags is within 2 km of a Class 1/2 contact** (nearest 2.98 km), so no note was added to them.
- **Recall on 43 real contacts:** a flag (score ≥ 12) lies within 0.5 km of 7 of them and within 1 km of 12. Chance
  would give about 2% and 9%. Most contacts are a few metres across and were found in full-resolution data, so the 5 m
  scan misses most of them. This confirms, on real cases, that the mosaic scan cannot stand in for the original review.

## Pilot (first pass, same method)

The pilot scanned 282 tiles first: the route-fit end, the repo's steep patches, the GA 2022 review circle, the two
control tiles and the 24 negatives (31,000 km² of sonar; outputs kept in `data/sonar-scan/pilot/`). It gave the same
rates as the full run for the same areas. In the GA 2022 review circle (10 NM around 33.177°S 95.3°E), the three
highest flags checked were a SAS nadir artefact, sediment texture and a point on the edge of a rough patch. GA lists its
11 contacts by sonar line name only, so they cannot be matched to our flags; nothing contradicts GA's conclusion.

## What a 5 m pixel can and cannot show

- **Can:** large or strongly reflecting objects (an 80 m ship), dense debris fields of a few hundred metres (IOS-001),
  rock outcrops, knolls and scarps, swath geometry, holidays and in-swath shadow.
- **Cannot:** pieces of 1-5 m are one pixel at most, averaged with 25 m² of seabed and resampled from 0.1-1 m data. They
  show only if far stronger than the seabed around them, and then look like a speckle spike or a small rock. Shadows of
  objects a few metres high are one to a few pixels long. An AF447-like debris field might appear as a patch like
  IOS-001; a sparse field of small pieces probably would not.
- **So:** this scan can neither find nor rule out MH370's debris. It points at places where the 5 m picture has something
  isolated and strong on smooth seabed; every such flag needs an expert look at the full-resolution data (on request
  from GA) and at the original search's contact list (not public).

## Limits

- Two controls only, both much larger than aircraft pieces, both deep-tow; the threshold is tuned on them.
- SAS (Go Phoenix, DHJ) has no control; its scores are uncalibrated. The AUV mosaic fails the ship control.
- Mosaic artefacts (nadir strips, seams, swath ends) are only partly suppressed.
- Slope is from a 450 m grid, so small outcrops on flat ground are not suppressed by it.
- The triage is by eye, by non-experts, on 5 m pictures.
- The detector does not know what the 2014-17 search logged; the original contact list is not public.

## Next steps (if wanted)

- Ask GA (clientservices@ga.gov.au, cc ausseabed@ga.gov.au) for the full-resolution lines under the 9 unexplained sites
  (#33 first: an unassessed far-range band) and #47, and for the Class 3 contact list, to see whether they were logged.
- For #33, ask Ocean Infinity or the Malaysian AAIB whether their 2018 AUV coverage overlapped this ATSB edge.
- A detector trained on real aircraft debris examples would need the full-resolution data (about 3 TB for 4,900 km² in
  2022, so tens of TB for the whole search).

## A blind re-reading by a contributor (GitHub issue #8, added 1 January 2027)

Nekoo1107 had the public 5 m sonar mosaics near the 7th arc read by eye by AI readers (Claude), each working alone and
knowing that some images held an artificial debris field but not which. That gives a measured miss rate rather than a
guess. Nothing from it is drawn on the map.

**Method.** Artificial fields of three kinds were hidden in the images: compact (about 500 x 150 m), small dense
fragments (160 x 110 m) and a loose scatter over 1-2 km.

| What was read | Images | Artificial fields found |
|---|---|---|
| Deep tow, 7.6 km overview sheets, about 22,300 km² | 415 | 49 of 62 bright, 4 of 34 faint |
| Deep tow, 2.8 km close-ups, 33-38.5°S | 5,191 | 485 of 579 |
| Go Phoenix SAS, 2.8 km close-ups, within 15 km of the arc, 32.7-35.2°S | 1,671 | 134 of 162 |

In a harder test with fields built from real accidents (AF447, SAA295, AI182, Adam Air 574), two readers found 41 and 42
of 45; with echoes copied from real objects in the mosaics (shipwrecks, a drum, a cable), 28 and 29 of 45, missing
mostly the small or faint ones.

**Result: no wreck found.** No real mark convinced on closer view: in a blind re-judging of the Go Phoenix marks, the
artificial fields got a median 92% "man-made" and the highest real mark 45%. An automatic search for isolated hard
echoes over 72,000 km² of deep tow gave 300 best spots; the known wreck HH0009 (37.891°S 88.987°E) scored above all of
them.

**Six spots left unexplained, probably rock** (the contributor's own reading):

- 34.9714°S 92.9656°E, 34.8409°S 93.2987°E, 34.5371°S 93.3786°E, 34.1453°S 94.1610°E: compact groups of small echoes,
  60-125 m, on smooth ground, with no published contact within 2 km. Perhaps 40-65 similar groups exist elsewhere in the
  mosaic, with no concentration near the arc.
- 37.0290°S 89.4666°E: about 25 hard echoes in 200 x 200 m in a shallow basin, picked by a reader and the automatic
  search independently; denser than any simulated accident field, and about nine similar spots exist elsewhere.
- 37.5520°S 89.0301°E: a round echo about 75 m across on flat ground, under 1 km from the arc; four similar spots sit at
  the edge of the band under the towfish elsewhere.

**Limits.** The known shipwreck at 35.553°S 92.331°E (contact FE0152) was not recognised, even in the last test: at 5 m
a real wreck can stay invisible. The artificial fields are the contributor's own models, and the readers are not
professional sonar analysts. Only the full-resolution survey lines could settle the rough ground. This does not exclude
anything for certain.

Source: GitHub issue #8 of this repository, Nekoo1107 (images, positions, key and scores on request from the author).

## Reproduce

```
node src/slope.js                  # once, if data/bathy/slope.f32 is missing
node src/sonar-scan.js fetch       # once: streams the four GeoTIFFs (5.7 GB) into data/sonar-raw/
node src/sonar-scan.js full        # ~45 min, resumable (data/sonar-scan/full-progress.jsonl): sources/sonar-scan.json,
                                   # data/sonar-scan/flags-full.json, top-40 crops and contact-sheet.png
node src/sonar-scan.js             # the pilot (282 tiles, ~10 min)
node src/sonar-scan.js debug <lat> <lon> [deeptow|auv|gophoenix|dhj] [half-km]   # inspect one spot
node src/sonar-scan-layer.js draft # layer draft from sonar-scan.json + sonar-scan-triage.json
node src/sonar-contacts.js         # GA's 43 Class 1/2 contacts -> layers/sonar-contacts-2014-17.geojson + flag matches
node src/sonar-scan-layer.js draft # layer draft from sonar-scan.json + sonar-scan-triage.json (+ contact matches)
node src/sonar-scan-layer.js       # layers/sonar-scan.geojson from the draft
node src/sonar-seabed-check.js -34.3572 93.31691 flag33   # GA ship multibeam depth/slope/backscatter at #33 (~7 min;
                                   # needs data/bathy-ga150/bathy150.tif, member 0 of the GA 150 m bathymetry zip)
node src/build-web.js              # web copies
```

## Sources

- Geoscience Australia, MH370 Phase 2 5 m sonar mosaics, ga/120969, CC BY 4.0:
  https://files.ausseabed.gov.au/survey/MH370-Phase2-SOnarImagery-Backscatter-5m-2018.zip
- ATSB and Geoscience Australia, *MH370 Data Review – Final Report*, 8 March 2022:
  https://www.atsb.gov.au/sites/default/files/2024-02/mh370-data-review-2022-final-report-v2.pdf (read from the Wayback
  Machine copy)
- R. Anderson, WA Museum Report No. 322, *Maritime archaeological analysis of two historic shipwrecks located during the
  MH370 aircraft search* (2018): https://museum.wa.gov.au/maritime-archaeology-db/sites/default/files/no-322-mh370-shipwreck-analysis.pdf
- ATSB fact sheet *MH370: Sonar contacts* (2016), Chinese edition `cn_sonar_contacts_sept_2016.pdf` (Wayback Machine).
- ETOPO 2022 15", NOAA NCEI, via `src/slope.js`.
