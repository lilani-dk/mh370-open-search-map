# Rough seabed and the chance a wreck was missed

*Frederik Lilani and Claude, 30 November 2026.*

The "what's left" model used to give the 2014–17 search the same detection chance everywhere (95%). Sonar sees less on
steep and complex seabed, so this adds the terrain, using the ATSB's own numbers wherever they exist.

## What the ATSB reported

From *The Operational Search for MH370* (ATSB, 3 October 2017; page numbers as printed):

- Deep-tow side-scan reached "approximately 98 per cent sonar coverage overall with a single pass" (p.86).
- **Data gaps** came from terrain avoidance (towfish more than 300 m above the seabed), **shadow** ("terrain masked the area
  behind it … or a high down slope gradient"), going off track, and equipment failure (pp.86-87). They were rated 0%.
- **Lower probability of detection (LPD) areas**, where sonar data exists but "complex geology" could hide debris, were rated
  **50–90%, nominally 70%**. Good coverage was rated ">95 per cent confidence of detection" (p.95). 48% of LPD areas were searched
  at least twice (p.86).
- After the AUV infill, **568 km² of gaps** remained (shadow 312.9, terrain avoidance 218.8, equipment 17.1, off track 19.2) and
  **2,510 km² of LPD** (Fugro Table 4.1, PDF p.233). Over 90% of the gaps are caused by terrain.
- No slope limit in degrees is given. The outlines of the gaps and LPD areas have not been published.

## What we did

1. **Slope** from ETOPO 2022 (15 arc-seconds, about 450 m; in this area it carries the 2014–17 survey bathymetry through
   GEBCO): `src/slope.js`. Real slopes at the sonar's scale are steeper than a 450 m grid shows.
2. **Who covered the steep ground** (from the traced coverage layers): the AUV covered 11% of the searched seabed under 5°,
   38% at 10–15° and 60% above 20°. Steep ground was clearly targeted for AUV follow-up, but 30–51% of it was covered by
   the deep-tow sonar alone.
3. **Model** (`src/residual.js`, `sources/residual-config.json`): the steepest 2,510 km² of the 2014–17 coverage get the LPD
   detection chance, the rest keeps 95%. The LPD figure is 0.80 = 0.52 × 0.70 (searched once) + 0.48 × 0.91 (searched twice).
   **Assumption:** that the LPD areas are the steepest ground. The report describes them as complex terrain, but their real
   outlines are not public.
4. **Patches** (`src/steep-patches.js`, layer `steep-patches`): the 1,568 steep patches ranked by the probability the model
   leaves in them; the top 40 are on the map.

## Results

- **Check against known facts.** The patch ranked first is at **34.52°S 93.84°E**: 52 km², slopes to 38°, covered only by
  Go Phoenix's synthetic aperture sonar. Victor Iannello and co-authors reported a steep slope at **34.53°S 93.84°E** that
  the towed sonar never fully scanned (about 30.5 km², mh370.radiantphysics.com, 2020–2025). Ocean Infinity's 2025 plan
  named steep ground missed by earlier searches as its high-priority area. The model found the same slope from the seabed
  shape alone. Part of its high rank comes from the Independent Group estimate (34.23°S 93.79°E) nearby.
- **Small effect overall.** All steep patches together hold 0.35% of what is left. 8.7% of what is left lies inside the
  2014–17 coverage, and the steep patches hold 4% of that. Patch #1 holds 0.5% of it: the best single re-check target inside
  the old search area, but no hotspot.
- **Our suggestion does not move.** With terrain in the model, the suggestion is the same: about 2,800 km² at
  35.4–36.0°S 92.7–93.4°E, starting at 35.69°S 93.03°E. Four terrain cases (no adjustment, LPD 50%, LPD 90%, LPD area doubled)
  all leave the 50% area at about 35.8°S 93.1°E (`sources/sensitivity.md`).

## What would make this better

- The ATSB/Fugro gap and LPD polygons. Geoscience Australia used them in a 2022 review, but they are not public.
- The 40 m and 110 m Geoscience Australia bathymetry grids instead of the 450 m ETOPO, for slopes at the sonar's scale.
- Ocean Infinity's 2018 and 2025–26 coverage, including where their AUVs went over steep ground.
