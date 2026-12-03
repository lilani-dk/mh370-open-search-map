# "Where it might be" layers: research notes (2026-11-30)

Output: `likely-estimates.json` in this folder (compiled 30 November 2026; file paths in these notes refer to the compiler's working copies).
(CSIRO drift I and III, ATSB 2022 Data Review, Blelly & Marchand 2023, Godfrey et al. 2023), each with a `.txt` from pdftotext.

## Solid (official, exact numbers printed in the source)
- **CSIRO III point 35.6S 92.8E** (Griffin & Oke, EP174155, 26 Jun 2017, p.iv and p.22; quoted in ATSB Ops search p.113 and p.119).
  Lower-likelihood western points: CSIRO says 34.7S 92.6E and 35.3S 91.8E. The ATSB final report (p.114) instead says "near 35.2S 91.9E". The two sources differ; use CSIRO's own figures.
- **CSIRO I "near 35S"**, with a prospective range of 36-32S (EP167888, 8 Dec 2016). Footnote: "near" means +/-0.5 deg. There is no longitude.
- **First Principles Review (20 Dec 2016)**: area of about 25,000 km2, within about 25 NM of the arc. The latitude limits differ inside the report: "approximately 33S to 36S" on p.3 and "32.5S and 36S" on p.23. **There are no coordinates and no polygon.** Figure 14 shows it only as an image.
- **ATSB final report (Oct 2017)**: "an area of less than 25,000 km2 which has the highest likelihood" (Executive summary, PDF p.4). It repeats CSIRO's 36-32S and 35.6S 92.8E.
- **DST Group / ATSB Dec 2015**: indicative area refined to **36.1S-39.5S** (Ops search p.73). The **DSTG pdf peak is never given as a number**, only as images (DSTG book Fig. 1.1 and 10.10). If you want the peak, trace it from Fig. 1.1 (axes 82-98E, 33-41S) and flag it `traced`. I did not trace it, because no PDF rasteriser was available. The embedded JPEGs in `img/dstg/` are other figures.
- **ATSB Oct 2014**: 33.5-38.3S on the 7th arc (historical).
- **Inmarsat (Ashton et al. 2015)**: 34.7S 93.0E. This is the last-contact point of one *example* path, and the authors say it is not unique. It is not an impact estimate. I found no "Inmarsat 38S" figure in any source.
- **Debris**: the SIR (2018) Fig. 1.12B and Table 1.12A, pp.139-153, give 27 items: 3 confirmed (1 flaperon, 10 left outboard flap, 19 right outboard flap), 7 almost certain, 8 highly likely, 2 likely and 7 not identifiable. Item numbers, dates, place names and classifications are exact as printed.
- **Items 28-32** (added 3 December 2026): the investigation's *Summary of Possible MH370 Debris Recovered*
  (updated 30 Dec 2018) adds five Madagascar pieces, handed to Malaysia's Transport Minister on 30 Nov 2018. Item 31, a cabin
  floor panel from Sandravinany, is "likely from MH370" (p.16) and is now in the debris list and the drift fit. It was found
  "between late 2016 and late 2017"; the drift test uses 31 Dec 2017, the latest possible date. Items 28-30 and 32 are not
  identifiable.
- **Pieces not used in the drift fit** are in `sources/debris-other.json` and drawn as small rings on the debris layer:
  the 11 official "not identifiable" items, 5 finds that were ruled out (Maldives 2015, Thailand 2016, Kangaroo Island 2016,
  Queenscliff 2016 and Western Australian beaches), and 5 pieces claimed by others but never officially assessed (the
  Antsiraka finds reported in 2019-2023 and personal items given to Malaysia in 2016). No newer find was found for 2024-2026,
  and no Malaysian statement after December 2018 assesses the claimed pieces.

## Approximate / unofficial
- **Debris coordinates**: the SIR publishes none. I geocoded place names with OpenStreetMap Nominatim, so these are town, beach or island centroids, flagged in `position_basis`. Two places (three items) could not be resolved and have lat/lon null: Daghatane (item 2) and Antsiraka beach (items 16 and 18). Ilot Bernache (item 10, confirmed) was placed later on the OpenStreetMap islet "Ilot Bernaches" (name match); the SIR gives its find date as 10 May 2016 in Table 1.12A and 8 May 2016 in the text. The SIR puts item 1 in "Saint-Denis", but the flaperon was widely reported as found near Saint-Andre. The SIR names no finders. Ulich et al. 2020 thank Gibson, Begue, Lotter, Kruger and others, but do not match names to items. The ATSB says 18 items were "very likely or almost certain" (Ops search p.106). The SIR's later count is 3 + 7 + 8 = 18 at "highly likely" or above.
- **Ulich et al. 2020**, 34.2342S 93.7875E. Uncertainty is 1-sigma 19.2 NM along the arc and 16.3 NM across it. The A1 area (98%) is 91 x 74 NM, 23,050 km2 (p.55). Areas A2 and A3 are on p.56.
- **Godfrey Dec 2021 (WSPR)**, 33.177S 95.3E. This comes from a primary *official* citation: ATSB/GA Data Review, 8 Mar 2022, p.5. That review found it "highly unlikely" there is a debris field in the reviewed data, which covered 29% of a 40 NM radius.
- **Godfrey, Coetzee & Maskell 31 Aug 2023**, 29.128S 99.934E (p.2). The key area is a 70 x 42 nmi rectangle (p.48). The blog gives a 30 km radius instead. Godfrey's point has moved several times: 33.2S 95.3E, then about 30S 98.7E (Sep 2022, press only), then 29.1S 99.9E. All WSPR results conflict with the owner's own blind test.
- **Blelly & Marchand 2023**: mid-point 35.70S 93.03E, northernmost point 35deg31'S 93deg02'E, about 1,200 NM2. Godfrey's blog wrongly gives the area as km2.
- **Lyne 2024 (J Nav)**: "near where 33S meets the longitude of Penang". I supplied the longitude (about 100.3E).
- **Kristensen (arXiv, 2018)**: 13.279S 106.964E, later 13.42S 106.66E. This is an outlier that the drift evidence contradicts.

## Not found / not included
- No primary source with coordinates for an Iannello & Godfrey 2017 point.
- Nothing from the BEA or the French Gendarmerie with coordinates.
- Nothing from Byron Bailey with coordinates.
- An Ocean Infinity 2018 "priority" point. The repo already has the OI 2018 sites.
- The Sep 2024 press figure 29.17885S 99.85352E (no primary source).
- The CSIRO Part II PDF. The ATSB site resets scripted downloads; Part III and Ops search p.113 summarise it.
- Map suggestions: draw lat_range entries as 7th-arc segments, +/-25 NM where the source says so, and label them `derived`. Show WSPR, Lyne and Kristensen only as labelled minority or outlier claims.
