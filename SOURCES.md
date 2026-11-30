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

## Background

- ATSB, *The Operational Search for MH370* (final report, 3 October 2017).
- Research notes behind this project: "MH370 open data and gaps" (30 November 2026), in the maintainer's research folder.
