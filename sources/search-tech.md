# How the search works: the numbers and their sources

*Frederik Lilani and Claude, 5 December 2026. Page: `search-tech/index.html`. Every number on the page is listed here
with its source. The 3D scenes (including the two sonar figures: the cross-section and the lawnmower pattern) are
drawings to explain the idea, not real data; the lawnmower's swath and line spacing are to scale, the vehicle is not. Five
of the six "How much detail" tiles are real images of one wreck, credited below; the sixth is a marked drawing.*

## Sources

- **[ATSB]** ATSB, *The Operational Search for MH370*, 3 October 2017,
  https://www.atsb.gov.au/sites/default/files/media/5773565/operational-search-for-mh370_final_3oct2017.pdf. Page numbers
  are the printed ones. Text copy used for checking: `data/glide-src/opsearch.txt` (git-ignored data folder).
  **[Fugro]** is Fugro's *Search for MH370, Summary Report All Vessels* (FRPT GP1500_SUM_Vol7), an appendix of the same
  PDF, cited by its own page numbers ("p.12 of 52").
- **[K6000]** Kongsberg, *HUGIN 6000* datasheet, 110-0047669/A. Kongsberg's server returned errors on 5 December 2026;
  read from the Wayback Machine copy of 13 March 2026,
  https://web.archive.org/web/20260313193701/https://www.kongsberg.com/globalassets/kongsberg-discovery/autonomous-and-uncrewed-solutions/hugin/documents/110-0047669-b-hugin_6000_datasheet.pdf
  (SHA-256 3b474e42c6f48a0d595fed8adf5b09fbc493ac63db684058dfdf06f4a8be3745).
- **[K2018a]** Kongsberg, "Search for flight MH370 continues", January 2018,
  https://www.kongsberg.com/news/stories/2018/1/search-flight-mh370-continues/
- **[K2018b]** Kongsberg, "Next generation HUGIN here", December 2018,
  https://www.kongsberg.com/news/stories/2018/12/next-generation-hugin-here/
- **[MM260124]** Malay Mail, "Latest Ocean Infinity sweep maps over 7,200 sq km, but still no MH370 breakthrough",
  24 January 2026, quoting Malaysia's progress report for 6-15 January 2026,
  https://www.malaymail.com/news/malaysia/2026/01/24/latest-ocean-infinity-sweep-maps-over-7200-sq-km-but-still-no-mh370-breakthrough/206668
- **[AP251231]** AP via PBS NewsHour, "Latest deep-sea search begins for missing Malaysia Airlines Flight 370",
  31 December 2025, https://www.pbs.org/newshour/world/latest-deep-sea-search-begins-for-missing-malaysia-airlines-flight-370
- **[AP260308]** AP via PBS NewsHour, "Renewed search for missing flight MH370 comes up empty 12 years later as families
  press for answers", 8 March 2026, https://www.pbs.org/newshour/world/renewed-search-for-missing-flight-mh370-comes-up-empty-12-years-later-as-families-press-for-answers
- Already in `SOURCES.md`: the Malaysia AAIB / Ministry of Transport statement of 8 March 2026 (7,571 km², 28 days),
  the Minister of Transport on 29 June 2026 (contract to 30 June 2027, 7,428.54 km²), Ocean Infinity's 2024 slide (about
  15,000 km², 33-36°S, ~45 NM), Ocean Infinity's 29 May 2018 statement (over 112,000 km²) and the data availability
  (5 m public mosaics; full-resolution data on request; deep tow about 0.7 m).

## Today: AUVs

| On the page | Value | Source |
|---|---|---|
| Depth rating, HUGIN 6000 | 6,000 m | K6000 |
| Endurance | 65-76 h at 3 knots with all sensors running | K6000 |
| Endurance, as quoted for the 2018 search | about 48 h | K2018a (not on the page; the page says "up to two or three days") |
| Speed | 2-5 knots, typically 3-4 | K6000 |
| HISAS 1032 resolution | 5 × 5 cm | K6000 |
| HISAS 1032 range | 240 m at 3 knots, 185 m at 4 knots (each side) | K6000 |
| Area coverage | 2-2.5 km² per hour | K6000 |
| HUGIN Superior swath | about 1,000 m at 2.5 knots | K2018b |
| Navigation drift | 0.08% of distance travelled (CEP50, straight line) | K6000 |
| Navigation | Sunstone INS, DVL, USBL aiding with Kongsberg HiPAP, terrain navigation | K6000 |
| Standard sensors | HISAS 1032, EM 2040 multibeam, sub-bottom profiler, colour camera with LED lights, laser profiler, magnetometer | K6000 |
| Free flying, untethered | "free flying" | K2018a |
| AUVs safer closer to the seabed, sharper data | | ATSB p.56 |
| 2018: up to eight HUGIN AUVs on Seabed Constructor | | K2018a |
| 2025-26: three Hugin AUVs on Armada 86 05 | | MM260124 |
| 2025-26: two AUVs | | AP251231 (reports differ; both are given on the page) |
| No find, no fee; 70 million US dollars; about 15,000 km² | | AP260308 |
| 28 days, 25-28 March 2025 and 31 December 2025 to 23 January 2026; about 7,571 km²; no finding | | AP260308; Malaysia AAIB / MoT 8 March 2026 (`SOURCES.md`) |
| Contract to 30 June 2027 for 7,428.54 km² | | Malay Mail 29 June 2026 (`SOURCES.md`) |

**Derived on the page, marked as a rough sum:** 7,571 km² / 28 days ≈ 270 km² per day; 2-2.5 km²/h × 24 h ≈ 48-60 km² per
day per standard HUGIN 6000. The difference suggests several vehicles, a wider sonar setting, or both. The model and
settings used in 2025-26 are not published, so this is not a claim about them.

## 2014-17: towed sonar

| On the page | Value | Source |
|---|---|---|
| Cable in 4,000 m of water | 8,000-9,000 m | ATSB p.55 |
| Cable on Fugro Discovery | 10,000 m (4,500 m recovered after the loss) | ATSB p.132 |
| Two-body tow: depressor and neutrally buoyant tether | | ATSB p.55 |
| End-of-line turn | up to 12 hours | ATSB p.55 |
| Position accuracy | about 50 m at 8-9 km range | ATSB p.56 |
| Side-scan frequency | 75 kHz (EdgeTech 75 and 410 kHz chirp) | ATSB p.58; Fugro p.37 of 52 |
| Speed | 2.5-3 knots | ATSB p.58 |
| Validated swath | 2,000 m | ATSB p.58 |
| Line spacing / overlap | mostly 1,700 m, up to 300 m overlap | ATSB p.59; Fugro p.12 of 52 |
| Coverage | over 200 km² per operational day, excluding weather, downtime, turns | ATSB p.59 |
| Detection requirement | 2 m³, the size of a B777 engine core | ATSB p.54 |
| Nadir covered by multibeam | | ATSB pp.58-59 |
| ProSAS | 60 kHz SAS, 10 cm resolution, about 1.8 knots, 2,000 m swath; Go Phoenix, then Dong Hai Jiu 101 from January 2016 | ATSB p.59 |
| AUV 2014-17 | HUGIN 1000 (Echo Surveyor VII); same side-scan; up to 3.6 knots; missions typically under 26 hours | ATSB pp.56, 59; Fugro p.38 of 52 |
| ROV | Phoenix International Remora III, 6,000 m rated, from 2016 | ATSB p.57 |
| Vessel start dates | Go Phoenix 6 Oct 2014, Fugro Discovery 22 Oct 2014, Fugro Equator 15 Jan 2015, Fugro Supporter (AUV) 29 Jan 2015 | ATSB pp.64-65 |
| Six vessels, 966 days of underwater operations, 59 swings | | ATSB p.132 |
| Underwater search 6 October 2014 to 17 January 2017; about 120,000 km²; no debris found | | ATSB pp.62-63 |
| Bathymetry: mostly May-December 2014; 278,650 km² in the search area, 710,000 km² in all; Fugro Equator, Fugro Supporter, Zhu Kezhen | | ATSB p.45 |
| Earlier depth maps from satellite gravity data, coarse | | ATSB p.46 |
| Multibeam systems EM 302, EM 122, Reson 7150 | | ATSB p.50 (not on the page) |
| Weather: towed vehicles can work through worse weather than AUVs | | ATSB p.54 |

## What sonar sees

| On the page | Value | Source |
|---|---|---|
| Contact levels and counts | level 3: 618, level 2: 41, level 1: 2 | ATSB p.90 |
| Level 1 contacts | iron and coal remains of a wooden shipwreck; a scattered rock field | ATSB p.90 |
| Contacts investigated and eliminated | 82, by AUV, ROV or deep tow | ATSB p.90 |
| Shipwrecks found | four | ATSB p.90 |
| Re-imaging altitude for shipwreck #2 | about 35 m | Fugro p.29 of 52 |
| "probably outcropping rocks" | first note on FE0019 (IOS-001) | GA contacts layer, `sources/sonar-contacts.md` |
| AF447 | debris field about 600 m × 200 m at 3,980 m; searched 2009-2011 | ATSB p.53 |
| Shipwreck #1 = IOS-001 = FE0019 (Class 1); a 19th-century wooden sailing ship, first noted as "probably outcropping rocks" | | ATSB p.90; `sources/sonar-contacts.md` |
| Deep-tow line over shipwreck #1: 2,200 m swath; debris field about 300 m × 250 m | | ATSB Figure 67, p.92 (labels in the figure) |
| AUV mosaic: several passes, 410 kHz side-scan at 100 m range scale | | ATSB p.91 (text), Figure 68 p.92 |
| Anchor in AUV high-frequency sonar and in a black-and-white AUV photo | | ATSB p.92 (text), Figure 69 p.93 |
| SAS tile resolution | 10 cm ProSAS (2014-16); 5 cm HISAS 1032 | ATSB p.59; K6000 |

## Images in the "How much detail" tiles

All five real images show the same place, shipwreck #1 (IOS-001, contact FE0019). Files are WebP, kept small.

| File | What | Source and licence |
|---|---|---|
| `images/sonar/wreck-ios-001.webp` (400 px, 2 km) and `-full.webp` (800 px, 1 km) | 5 m deep-tow side-scan mosaic, crop and ring added | Geoscience Australia, MH370 Phase 2 5 m sonar images, CC BY 4.0, © Governments of Australia, Malaysia and the People's Republic of China, 2018. Made by `src/sonar-images.js` (see `SOURCES.md`, sonar section) |
| `images/search/atsb-fig67-deeptow.webp` (760 × 466, 26 KB) | Figure 67, initial deep-tow sonar line, shipwreck #1 | ATSB, *The Operational Search for MH370*, p.92, marked "Source: ATSB" |
| `images/search/atsb-fig68-auv-sss.webp` (760 × 434, 12 KB) | Figure 68, AUV side-scan mosaic of the site | ATSB p.92, "Source: ATSB" |
| `images/search/atsb-fig69-anchor-sonar.webp` (560 × 584, 57 KB) | Figure 69 left, the anchor in high-frequency AUV sonar | ATSB p.93, "Source: ATSB" |
| `images/search/atsb-fig69-anchor-photo.webp` (560 × 611, 14 KB) | Figure 69 right, the same anchor in an AUV camera image | ATSB p.93, "Source: ATSB" |

**ATSB licence.** The report is published under Creative Commons Attribution 3.0 Australia (CC BY 3.0 AU), except the
Commonwealth Coat of Arms, the ATSB logo and material owned by third parties. Figures 67-69 are marked "Source: ATSB", so
they fall under CC BY 3.0 AU. Credited under each tile as "Source: Australian Transport Safety Bureau", with a licence link.
The images were taken from the PDF (SHA-256 bb6ccea27d83d42caeaea2dfaad9c8b0b8e9e12c7e75c103fbf0e09628509bf3, PDF pages
101-102) with pdf.js, which reads the embedded pictures unchanged, and converted to WebP with sharp; nothing else changed.

**Not used.** No public synthetic aperture sonar image of this wreck (or of any MH370 contact) was found: the 2014-16
ProSAS data and the 2018 and 2025-26 HISAS data are not published as pictures. That tile is a drawing, labelled "Drawing".
No open licence was found for Kongsberg's or Ocean Infinity's own HISAS sample pictures, so they are not copied. ATSB Figure 70
(AUV photo mosaic) was left out to keep the page light.

## The seabed

| On the page | Value | Source |
|---|---|---|
| Broken Ridge | about 1,200 km long, more than 40 million years old | ATSB p.48 |
| Depth north of Broken Ridge | 635-5,800 m; seamounts; landslides kilometres long | ATSB p.49 |
| Depth south of it | 2,300-5,300 m; ridges, volcanoes and valleys | ATSB p.50 |
| Single-pass coverage | about 98% | ATSB p.86 |
| Terrain avoidance gap | towfish altitude over 300 m | ATSB p.86 |
| Shadow gaps | | ATSB p.86 |
| Complex areas revisited by AUV | | ATSB p.89 |
| Towfish lost on a volcano | 24 January 2016, about 2,500 m deep; recovered by ROV by 3 February 2016 | ATSB p.132 |

## Not verified, left out

- A typical survey altitude for the 2025-26 AUVs (no published figure was found). The page says only "a short way above
  the seabed" and that AUVs fly closer than a towed sonar (ATSB p.56).
- Which HUGIN model, sonar and line spacing Ocean Infinity used in 2025-26.
- Armada 86 05's own specifications (length, launch and recovery system).
- The ATSB web page on sonar contacts that gives 35-50 m for re-acquisition passes could not be loaded on 5 December 2026;
  only the Fugro report's "approximately 35 m" for one shipwreck is used.
