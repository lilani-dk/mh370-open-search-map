# Sources

## Official layers (method `official`)

- **Geoscience Australia, AusSeabed GeoServer (WFS):** `https://warehouse.ausseabed.gov.au/geoserver/wfs`, the
  `ausseabed:*_L0_Coverage` layers for the MH370 search. Fetched by `src/fetch-official.js`; the fetch date is in each feature.
  - The deep-tow side-scan layer is a detailed outline of the sonar swaths (it also carries an `area_km2` property from GA).
  - The two synthetic aperture sonar layers (DHJ, Go Phoenix) and the 2017 bathymetry layer are survey boundaries with only
    a few points: they show where a survey took place, not what was covered.
  - The AUV side-scan coverage is not offered as vector data on this server (only as a raster map layer); it will be traced.
- **Licence:** CC BY 4.0, "Governments of Australia, Malaysia and the People's Republic of China, 2018", as stated with the
  phase 2 data release (DOI 10.4225/25/5b0cd2b84a2dc). Not yet checked on GA's own catalogue page: to confirm.

## The 7th arc (method `derived`, `src/seventh-arc.js`)

- **Ashton, C., Bruce, A. S., Colledge, G., Dickinson, M. (2015).** "The Search for MH370". *Journal of Navigation* 68(1),
  1–22. doi:10.1017/S037346331400068X. Eq. 1 (BTO model), Table 2 (Perth ground station position), Table 3 (bias
  −495,679 µs), Table 4 (satellite position and velocity; rows 00:10:00 and 00:20:00 used), section 3.3 (BTO 18,400 µs at
  00:19:29).
- **ATSB, *MH370 – First Principles Review* (20 December 2016).** p.17 (reference arc at 40,000 ft; 99% of the end points
  within 25 NM of the arc) and p.23 (the ±25 NM band).
- **Ulich, B., Godfrey, R., Iannello, V., Banks, A. (7 March 2020).** *The Final Resting Place of MH370*. p.51: the 7th arc
  at BTO 18,390 µs and 20,000 ft, with the point 34.2342°S, 93.7875°E, used as the self-check.

## Ocean Infinity 2018 (method `traced`, `src/trace-oi-2018.js`)

- **Malaysia, Ministry of Transport, *MH370 Operational Search Update*, 24 April 2018 (English), Diagram 1.** Formerly at
  mh370.gov.my; archived: https://web.archive.org/web/20201109021509id_/http://mh370.gov.my/en/mh370-underwater-search-2018?download=139:24-april-2018-english-version
  (SHA-256 e54c75ed9c4deea4b41ddc5494fbbdd4f6ecc861a76f0d470b671d22d5931be0). Site versions P04S01_v11, P04S02_v18,
  P04S03_v16, P04S04_v7.
- **Same series, 29 May 2018:** 88,200 km² searched in Sites 1 to 3 and 18,000 km² in Site 4 as of 27 May 2018.
  https://web.archive.org/web/20190920215828id_/http://mh370.gov.my/en/mh370-underwater-search-2018?download=150:29-may-2018-english-version
- **Ocean Infinity, "Conclusion of current search for Malaysian Airlines flight MH370", 29 May 2018:** "over 112,000 km²".
- No vector outline or sonar data of the 2018 search has been published.

## Background

- ATSB, *The Operational Search for MH370* (final report, 3 October 2017).
- Research notes behind this project: "MH370 open data and gaps" (30 November 2026), in the maintainer's research folder.
