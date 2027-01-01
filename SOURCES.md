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

- **Ashton, C., Shuster Bruce, A., Colledge, G., Dickinson, M. (2015).** "The Search for MH370". *Journal of Navigation* 68(1),
  1–22. doi:10.1017/S037346331400068X. Eq. 1 (BTO model), Table 2 (Perth ground station position), Table 3 (bias
  −495,679 µs), Table 4 (satellite position and velocity; rows 00:10:00 and 00:20:00 used), section 3.3 (BTO 18,400 µs at
  00:19:29).
- **ATSB, *MH370 – First Principles Review* (20 December 2016).** p.17 footnote 3 (reference arc at 40,000 ft) and p.23 (Conclusions 2: "99% of the DST
  Group analysis results lie within 25 NM to the east and west of the arc").
- **Ulich, B., Godfrey, R., Iannello, V., Banks, A. (7 March 2020).** *The Final Resting Place of MH370*. pp.51-52: the 7th arc
  at BTO 18,390 µs and 20,000 ft, with the point 34.2342°S, 93.7875°E, used as the self-check.

## The flight (`src/flight.js`, `sources/flight-events.json`)

- **Malaysian ICAO Annex 13 Safety Investigation Team, *Safety Investigation Report MH370 (9M-MRO)*, MH370/01/2018, 2 July
  2018.** Section 1.1 (pp.1-21), Table 1.9A (ACARS positions, p.113), Table 1.9C (pp.124-130). Page references in the events
  file give the printed page and the PDF page.
- **ATSB, *The Operational Search for MH370*, 3 October 2017,** Tables 3 and 4 (pp.9-11).
- **Ashton et al. (2015),** Tables 1 and 6 (BTO and BFO of every handshake), Table 4 (satellite position and velocity).
- **AIP Malaysia, ENR 3.3** (RNAV routes N571 and M765): waypoint coordinates (IGARI, VAMPI, MEKAR, NILAM, IGOGU, ...).
- **Not official, used only where flagged:** Ulich et al. (2020) for two positions near Penang.
- What is solid, what is derived and the conflicts between sources: `sources/flight-events-notes.md`.

## Ocean Infinity 2018 (method `traced`, `src/trace-oi-2018.js`)

- **Malaysia, Ministry of Transport, *MH370 Operational Search Update*, 24 April 2018 (English), Diagram 1.** Formerly at
  mh370.gov.my; archived: https://web.archive.org/web/20201109021509id_/http://mh370.gov.my/en/mh370-underwater-search-2018?download=139:24-april-2018-english-version
  (SHA-256 e54c75ed9c4deea4b41ddc5494fbbdd4f6ecc861a76f0d470b671d22d5931be0). Site versions P04S01_v11, P04S02_v18,
  P04S03_v16, P04S04_v7.
- **Same series, Update #18, 29 May 2018 (the last one):** "Total area covered as of 27 May 2018 within Site 1, Site 2 and
  Site 3 is 88,200 square kilometres and 18,000 square kilometres within Site 4." Its Diagram 3 shades the surveyed part of
  Site 4; the north end of the box was still being surveyed. Re-fetched and checked on 30 November 2026 (SHA-256
  48421a60fad43a7bb5d5bc7cc3d3d03c454af9d151de7fcb69f013011b5f99ac).
  https://web.archive.org/web/20190920215828id_/http://mh370.gov.my/en/mh370-underwater-search-2018?download=150:29-may-2018-english-version
- **Ocean Infinity, "Conclusion of current search for Malaysian Airlines flight MH370", 29 May 2018:** "over 112,000 km²".
  That is about 6,000 km² more than the 27 May total, which suggests Site 4 was finished, but no map confirms it. (This quote
  was read from the archived document during research; an independent check on 30 November 2026 could not re-fetch it.)
- All 18 weekly updates (30 January to 29 May 2018) are archived at the same address (`download=108` to `151`). Diagram 1
  of each shades whole site boxes, but from Update #6 each also has one small map per site with the surveyed area shaded
  (progress maps, incl. coverage outside the boxes from #9). Those are traced in `src/trace-oi-2018-coverage.js`
  (layer `oi-2018-coverage-traced`, maps of #10, SHA-256 c5ec6e4c39215db3b9041095f0cab686806ab5a1787ee9a5c80b58cde7e7d7c8,
  and #18; method, fit errors and areas in `sources/oi-2018-traced.md`). No vector outline or sonar data of the 2018
  search, and no map of gaps inside the shading, has been published (checked 1 December 2026).

## Ocean Infinity 2025-2027 (method `approximate`, `src/oi-2025.js`)

- **Ocean Infinity search proposal slide, MH370 remembrance event, March 2024** (photo published on mh370search.com,
  5 May 2024): about 15,000 km², between 33° and 36°S, out to ~45 NM from the 7th arc, filling data gaps. No coordinates.
- **Malaysia AAIB / Ministry of Transport statement, 8 March 2026** (reported by The Star): about 7,571 km² searched in
  28 operational days (25-28 March 2025 and 31 December 2025 to 23 January 2026), no findings. No map.
- **Minister of Transport, 29 June 2026** (Malay Mail): contract extended to 30 June 2027 for the remaining 7,428.54 km²;
  deployment window November 2026 to April 2027.

## Terrain (`src/slope.js`, `src/steep-patches.js`; write-up `sources/terrain.md`)

- **ETOPO 2022 v1, 15 arc-second surface elevation** (NOAA NCEI, doi:10.25921/fd45-gt74), tiles S15E075, S15E090, S30E075,
  S30E090 from https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/. Public domain.
- **ATSB, *The Operational Search for MH370*, 3 October 2017**, https://www.atsb.gov.au/sites/default/files/media/5773565/operational-search-for-mh370_final_3oct2017.pdf:
  coverage and data-gap types pp.86-87, confidence ratings (good >95%, lower probability of detection 50-90%, nominal 70%)
  p.95, gaps and LPD areas after AUV infill in Fugro Table 4.1 (PDF p.233).
- **Iannello, V. et al.**, posts on the unscanned steep slope near 34.53°S 93.84°E, https://mh370.radiantphysics.com (2020, 2023,
  2025). Used only to check the model, not as an input.

## Map aids (write-up `sources/map-aids.md`)

- **Seabed depth contours** (`src/depth-contours.js`): ETOPO 2022 v1, 15 arc-second surface elevation (NOAA NCEI,
  doi:10.25921/fd45-gt74; public domain; in the open ocean built from the GEBCO grid), tiles N15/N00/S15/S30 × E075/E090/E105,
  45°S-15°N, 75-120°E. Isobaths every 500 m from a 1′ mean grid.
- **Undersea feature names** (`src/undersea-names.js`): IHO-IOC GEBCO Gazetteer of Undersea Feature Names, www.gebco.net
  (the citation GEBCO asks for when its data are reproduced), downloaded from the database at NOAA NCEI,
  https://www.ngdc.noaa.gov/gazetteer/ (export API, approved names), 6 December 2026; raw copy in `data/gazetteer/`.
- **Latitude along the 7th arc**: drawn in the browser on the ATSB reference arc of `layers/arc7.geojson` (no new data).
- **Day and night**: the sun's position from the Astronomical Almanac's low-precision solar coordinates (no data file).

## The ocean on a day (NASA GIBS tiles, drawn in the browser; no data copied into this repository)

Both layers load NASA GIBS WMTS tiles (`https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/`) for the day picked, as NASA
serves them; a day GIBS has no data for draws nothing. Layer names, tile sets and dates checked in the GIBS capabilities
(`1.0.0/WMTSCapabilities.xml`) on 1 January 2027. NASA asks for this acknowledgement: "We acknowledge the use of imagery
provided by services from NASA's Global Imagery Browse Services (GIBS), part of NASA's Earth Science Data and Information
System (ESDIS)." Open data policy: https://www.earthdata.nasa.gov/engage/open-data-services-software-policies

- **Sea surface temperature**: GIBS layer `GHRSST_L4_MUR_Sea_Surface_Temperature` (tiles `GoogleMapsCompatible_Level7`,
  about 1.2 km a pixel), from *GHRSST Level 4 MUR Global Foundation Sea Surface Temperature Analysis v4.1*
  (`MUR-JPL-L4-GLOB-v4.1`), NASA JPL MUR MEaSUREs project, distributed by PO.DAAC. Daily since 1 June 2002, with a few
  missing days. Colours: GIBS colour map `GHRSST_Sea_Surface_Temperature` (°C).
- **Wind speed over the sea**: GIBS layers `SSMI_DMSP_F16_Wind_Speed_Over_Oceans_Descending` / `_Ascending` and the same for
  `F17` (tiles `GoogleMapsCompatible_Level6`), from *RSS SSMIS Ocean Product Grids Daily from DMSP F16 / F17 v7*
  (`rssmif16d`, `rssmif17d`), Remote Sensing Systems, distributed by NASA GHRC DAAC; 0.25° grid, one pass a day each way
  (Descending = local morning, Ascending = local evening). F16 is drawn over F17. GIBS has F16 from October 2003 and F17
  from December 2006 to now, with missing days (8 March 2014: both). Rain and the gaps between passes have no value. Speed only.
  Colours: GIBS colour map `SSMI_Wind_Speed_Over_Oceans_Ascending` (m/s; knots = m/s × 1.944).
- Not used: AMSR2 wind (`AMSRU2_Wind_Speed_*`, GIBS ends 1 September 2025), CYGNSS (2017-2021), monthly products.

## Globe view: 3D seabed (`src/terrain.js` -> `web/terrain/`) and CesiumJS

- **ETOPO 2022 v1, 15 arc-second surface elevation** (NOAA NCEI, doi:10.25921/fd45-gt74), tiles N00E075, N00E090, N00E105,
  S15E075, S15E090, S15E105, S30E075, S30E090, S30E105 from https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/. Public domain.
  Region 0-45°S, 78-116°E; heightmap tiles to about 2.4 km everywhere, 1.2 km in 22-43°S 82-106°E, 600 m over the searched areas
  2014-26. Land is set to sea level; the seabed fades to sea level over the outer 1.5° of the region.
- **Southern Indian Ocean (MH370) Bathymetry 2017 150m**, Geoscience Australia (CC BY 4.0),
  https://files.ausseabed.gov.au/survey/Southern%20Indian%20Ocean%20(MH370)%20Bathymetry%202017%20150m.zip: the finest level
  (about 300 m) inside the 2014-17 sonar search and the 2025-27 zone.
- Depths are drawn with a vertical exaggeration the visitor sets (default ×15, shown on screen); ×1 is true scale.
- **CesiumJS 1.147.0** (Apache 2.0), https://cesium.com/platform/cesiumjs/, loaded from cdn.jsdelivr.net with SRI hashes, only
  when the Globe view is opened. No Cesium ion services are used. Base maps as on the flat map (GEBCO WMS, Esri tiles, NASA GIBS).

## Search ships 2025-26 (`src/gfw-track.js`, daily GitHub Action)

- **Global Fishing Watch API v3**, loitering events (AIS) for ARMADA 78 06 (MMSI 563198900) and ARMADA 86 05 (MMSI 563283200),
  https://globalfishingwatch.org/our-apis/. Non-commercial use with attribution; delay about 3-4 days. Data and map by
  Global Fishing Watch, credited on the layer.
- **MH370-CAPTION** hourly AIS tracks of the finished trips (`src/caption-phases.js`, run by hand ->
  `sources/caption-phases.json`, `layers/caption-tracks.geojson`): Seabed Constructor 2018 (phases 1-4), ARMADA 78 06 2025
  (phases 1-2), TAN SUO YI HAO (April 2025), ARMADA 86 05 2025-26 (phase 3), https://www.mh370-caption.net/index.php/2025-armada-78-06-paths/
  (data files on trise5631.github.io). CAPTION does not name its AIS feed. Shown with credit; not covered by this map's CC BY
  licence. Since 2026-12-04 the 2025-26 "probably searched" footprint is drawn from these tracks (`src/ship-footprint.js`):
  every hour the ships moved under 5 knots inside 30-40°S, 88-100°E, widened by 2.5 km. The Global Fishing Watch events
  stay as dots, and are the fallback if the CAPTION file is missing.
- Reported total searched in 2025-26 (7,571 km², used to calibrate the footprint): Malaysia AAIB / Ministry of Transport,
  8 March 2026 (reported by The Star).
- Ship route between AIS positions (`src/gfw-live.js` with `src/sea-route.js`): where a straight line between two positions
  would cross land, the line drawn is the shortest way by sea (estimated, not a recorded track), on a land/sea grid
  (`sources/sea-mask.bin`, 0.025°) rasterised by `tools/make-sea-mask.js` from **Natural Earth** 1:10m land and minor islands
  v5.1.2 (public domain, https://www.naturalearthdata.com, via github.com/nvkelso/natural-earth-vector).

## Debris drift (`src/drift.js`, `src/drift-layer.js`; write-up `sources/drift.md`)

- **OSCAR v2 final** ocean surface currents, NASA PO.DAAC (doi:10.5067/OSCAR-25F20), daily 0.25°, through NASA OPeNDAP (free
  Earthdata account).
- **MERRA-2** tavg1_2d_slv_Nx (M2T1NXSLV v5.12.4) 10 m wind, NASA GES DISC (doi:10.5067/VJAFPLI1CSIV), through NASA OPeNDAP.
- **Nesterov, O. (2018)**, *Consideration of various aspects in a drift study of MH370 debris*, Ocean Science 14, 387-402,
  https://os.copernicus.org/articles/14/387/2018/ (25.5-30.5°S). Also used as a published estimate in the "what's left" model.
- **CSIRO (2017)**, *What debris and the Indian Ocean told drift modellers about MH370 search area*,
  https://www.csiro.au/en/news/all/articles/2017/april/mh370, and Griffin & Oke, *The search for MH370 and ocean surface drift*
  Parts I-IV (ATSB). Aerial search statement (26-32.5°S ruled out from 28 March 2014): ATSB Operational Search Fig 20 and Part IV.
- **NOAA Global Drifter Program**, 6-hourly interpolated data (Lumpkin & Centurioni; NOAA AOML), public AWS store
  s3://noaa-oar-hourly-gdp-pds/experimental/gdp6h_ragged_sep23.zarr, used to test the drift model.
- **Trinanes et al. (2016)**, J. Operational Oceanography 9(2):126-138, doi:10.1080/1755876X.2016.1248149.

## Seismic check (`src/seismic-*.mjs`; write-up `sources/seismic-test.md`)

- **IRIS Data Management Center**, FDSN web services: II.COCO, II.DGAR (IRIS/IDA network, doi:10.7914/SN/II), AU.XMIS, AU.NWAO
  (Australian National Seismograph Network, Geoscience Australia), 8 March 2014.
- **USGS** earthquake catalogue (FDSN event service).

## Ships in 2014 and the satellite light (`src/amsa-2014.mjs`, `src/light-route.js`)

- **AMSA and IMOS**, *Australian Search and Rescue Region: Vessel Tracking - Aggregated data product (2012 - ongoing)*,
  March 2014 file `cts_srr_03_2014_thinned_pt` (AODN open data,
  https://catalogue-imos.aodn.org.au/geonetwork/srv/api/records/2a5739e7-0cb8-444a-b83b-b2bc841b0ce8), CC BY-NC 4.0.
  Only one ship's reports are kept (`sources/amsa-2014-ship.json`); found by GitHub issue #7.
- **Satellite light**: B. Ulich and F. Bodin, https://hay.works/case/mh370, and V. Iannello, Radiant Physics, 13 Dec 2026.
  Position cited, no image copied. Route method from GitHub issue #2, caveat from issue #6 (Nekoo1107).

## Seabed Constructor 2018 (`src/gfw-2018.js`)

- **Global Fishing Watch API v3**, loitering events for SEABED CONSTRUCTOR (MMSI 257224000), January-June 2018.

## Pictures in the popups (`images/`, WebP)

- **Debris photos** (`src/debris-images.js`, record `sources/debris-images.json`; owner 2026-12-01: host only freely licensed
  photos, link the rest). Hosted (6 items): photos printed "Source: ATSB" in ATSB, *The Operational Search for MH370* (3 Oct
  2017, Figures 77, 78, 79, 81) and *MH370 Debris examination update 5* (Figure 1), CC BY 3.0 AU under the ATSB licence page
  ("With the exception of the Coat of Arms, ATSB logo, and photos and graphics in which a third party holds copyright, this
  publication is licensed under a Creative Commons Attribution 3.0 Australia licence"); and item 5 from Geoscience Australia
  Record 2017/11 (Tran et al. 2017, Figure 3b; Appendix G of the same ATSB report), CC BY 4.0. Linked, not hosted: the
  flaperon (ATSB search and debris update, Nov 2016, Figure 7, "Source: Bureau d'Enquetes et d'Analyses (BEA)") and every
  other item, at its page in the Malaysian ICAO Annex 13 Safety Investigation Team's *Summary of Possible MH370 Debris
  Recovered* (updated 30 December 2018; archived copy, SHA-256 369b5112…1b82), which prints no licence. Not used because the
  credit names a third party: ATSB Debris examination update 1 Figure 4 ("ATSB, Boeing"), update 2 Figures 1-2 ("Malaysian
  MOT / ATSB") and 3 ("Schalk Lückhoff"), *The Operational Search* Figure 80 ("ATSB and Ministry of Transport Malaysia").
  All PDFs are archived web.archive.org copies, checked by SHA-256 in the script.
- **Ship-light pictures** (`src/vbd-images.js`): NASA LAADS DAAC, VIIRS Day/Night Band VNP02DNB/VNP03DNB collection 2 (NASA data,
  free to use), cropped around each VBD detection; lights from VBD (Earth Observation Group, CC BY 4.0).

## Satellite tests (`src/vbd-ships.js`, `src/contrail-2014.js`; write-up `sources/satellite-tests.md`)

- **VIIRS Boat Detection (VBD) v23, final nightly global files, Suomi NPP.** Earth Observation Group, Payne Institute for
  Public Policy, Colorado School of Mines. CC BY 4.0. https://eogdata.mines.edu/products/vbd/ (free account). Method:
  Elvidge, C.D., Zhizhin, M., Baugh, K., Hsu, F.-C. (2015), *Automatic boat identification system for VIIRS low light
  imaging data*, Remote Sensing 7(3), 3020-3036. Files used and SHA-256: `sources/vbd-files.json`.
- **NASA LAADS DAAC:** VIIRS VNP02MOD/VNP03MOD collection 2 and Aqua MODIS MYD021KM/MYD03 collection 7, 7 March 2014
  (free NASA Earthdata account).
- **Malaysia, MH370 Operational Search Updates #1-#18 (2018)**, weekly site being surveyed (archived, see Ocean Infinity
  2018 above).

## Where it might be (`src/likely.js`, `sources/likely-estimates.json`)

- Every estimate and debris item carries its source and page in the layers; what is solid and what is approximate is in
  `sources/likely-estimates-notes.md`. Main sources: CSIRO drift studies I-III (Griffin et al. 2016-2017), ATSB First
  Principles Review (2016), ATSB Operational Search final report (2017), Ulich et al. (2020), Blelly & Marchand (2023),
  ATSB/Geoscience Australia MH370 Data Review (2022) for the WSPR point, and the Safety Investigation Report (2018),
  Figure 1.12B and Table 1.12A, for the debris (place names only; positions here are the places' coordinates).

## What's left (`src/residual.js`, `sources/residual-config.json`)

- Detection 95% for 2014-17: ATSB First Principles Review p.13 ("overall confidence of detection ... >95%"). Every other
  parameter and its source or the word ASSUMPTION is in the config file.

## Data availability (checked 30 November 2026)

- The only freely downloadable sonar imagery of the 2014-2017 search is the 5 m backscatter mosaic:
  https://files.ausseabed.gov.au/survey/MH370-Phase2-SOnarImagery-Backscatter-5m-2018.zip (5.7 GB; four tiled GeoTIFFs,
  about 5 m per pixel). The AusSeabed WMS serves the same 5 m layers; the WCS does not offer them.
- The high-resolution data (deep-tow ~0.7 m, synthetic aperture and AUV sonar ~10-25 cm) was on NCI project iy57 until it
  was decommissioned in April 2025. NCI's catalogue record (revised 14 April 2025) says it is available on request from
  Geoscience Australia (clientservices@ga.gov.au, cc ausseabed@ga.gov.au). Licence: CC BY 4.0
  (DOI 10.4225/25/5b0cd2b84a2dc).
- At 5 m per pixel, debris pieces of 1-10 m are at most one or two pixels, so an automated re-scan of the public mosaic
  could not credibly find or rule out a debris field. A re-scan would need the high-resolution data.

## How the search works (page `search-tech/`; every number in `sources/search-tech.md`)

- **ATSB, *The Operational Search for MH370*, 3 October 2017**, with Fugro's summary report in its appendix: the towed
  sonar, the 2014 bathymetry, the AUV and ROV of 2014-17, the contacts and the seabed (printed page numbers).
- **Kongsberg, *HUGIN 6000* datasheet 110-0047669/A** (Wayback copy of 13 March 2026, SHA-256 3b474e42…3745), and
  Kongsberg's news stories of January 2018 (MH370) and December 2018 (HUGIN Superior).
- **Malay Mail, 24 January 2026** (Malaysia's progress report: three Hugin AUVs on Armada 86 05) and **AP via PBS NewsHour,
  31 December 2025 and 8 March 2026** (two AUVs reported at the start; no find, no fee, 70 million US dollars).
- **Images of shipwreck #1 (IOS-001) in the "How much detail" tiles.** ATSB Figures 67, 68 and 69 (pp.92-93 of the 2017
  report, marked "Source: ATSB"), used under CC BY 3.0 AU (https://creativecommons.org/licenses/by/3.0/au/), credit
  "Source: Australian Transport Safety Bureau"; taken from the PDF unchanged and saved as WebP in `images/search/`. The 5 m
  crop is the existing `images/sonar/wreck-ios-001.webp` from Geoscience Australia's mosaic (CC BY 4.0, see above). No
  public synthetic aperture sonar image exists; that tile is a marked drawing. Details in `sources/search-tech.md`.

## Background

- ATSB, *The Operational Search for MH370* (final report, 3 October 2017).
- Research notes behind this project: "MH370 open data and gaps" (30 November 2026), in the maintainer's research folder.

## Icons

The interface icons are from [Lucide](https://lucide.dev) v1.74.0 (ISC licence, Copyright (c) Lucide Icons and Contributors), copied inline into `index.html` and `timeline/index.html`.
