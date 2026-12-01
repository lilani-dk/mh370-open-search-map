# MH370 Phase 2 sonar data: what is public (inventory)

*Checked 1 December 2026. Used by `src/sonar-scan.js` and `sources/sonar-scan.md`.*

## The short version

- The only sonar imagery anyone can download freely is Geoscience Australia's **5 m mosaics**: one 5.7 GB zip on AusSeabed
  holding **four Cloud-Optimised GeoTIFFs**, one per sonar system. Nothing is tiled into separate files; each system is a
  single large GeoTIFF with internal 512 x 512 tiles and 5 overview levels.
- The full-resolution data (10 cm SAS, about 0.5-1 m deep-tow side-scan, 1 m multibeam backscatter) is **not** downloadable:
  the NCI project (iy57) was decommissioned in April 2025 and the data is "available on request" from GA (`SOURCES.md`).
  GA's own 2022 review used about 80,000 files (about 3 TB) of it for 4,900 km².
- No BAG files, no per-line files, no contact lists and no contact positions are public. The two 19th-century wrecks are
  the only objects found by the search whose positions are published (WA Museum Report 322).

## Where the catalogue entries point

| Entry | What it actually offers |
|---|---|
| data.gov.au `43e4a1c9-4c9e-4b37-b625-dd535059eb05`, "The Search for Flight MH370 – Phase 2 5 m resolution sonar images for data visualisation" (modified 17 Oct 2025) | No files; two links: the AusSeabed Marine Data Portal and GA's ArcGIS story map. Describes SSS, SAS and "multibeam sonar backscatter" at 5 m, Sept 2014-Jan 2017. |
| data.gov.au `f3388a1a-…` and `ad14d401-…`, "The Search for Flight MH370 - Phase 2 Raw and Processed Data" | No files; the same two links. |
| AusSeabed file store | `https://files.ausseabed.gov.au/survey/MH370-Phase2-SOnarImagery-Backscatter-5m-2018.zip`: **5,741,836,074 bytes**, Last-Modified 2 Oct 2025, served by S3/CloudFront, supports HTTP range requests. |
| data.gov.au `73f4c180-…`, "MH370 Phase 1 Optimal Bathymetry" | `MH370Search_Surveys_GeoCAT_82625_GeoTIFF.zip` (113.7 MB): **rendered RGB map sheets** (8-bit RGB, UTM, about 116 m pixels, 1:1M sheet names such as SJ45, SJ46, SI46), not depth values. Useless for slope; we use ETOPO 2022 (which carries the same survey through GEBCO) instead. Downloaded, checked, deleted. |
| GA metadata (each GeoTIFF's `metadata.txt`) | Only a link: `http://pid.geoscience.gov.au/dataset/ga/120969`. |
| "Southern Indian Ocean (MH370) Bathymetry 2017 150m" (data.gov.au fead46bd-… and copies) | `https://files.ausseabed.gov.au/survey/Southern%20Indian%20Ocean%20(MH370)%20Bathymetry%202017%20150m.zip` (202.9 MB, no login): one deflated COG, float32 depths, EPSG:3857, 150 m cells. Can't be range-cropped inside the zip, so it is streamed out once (0.21 GB, `data/bathy-ga150/`). Used by `src/sonar-seabed-check.js`. |
| "Southern Indian Ocean (MH370) Backscatter 30m 2017" (data.gov.au 94919b28-…, GA ga/150685) | No file on data.gov.au. The download link is only in the AusSeabed WMS layer abstract: `https://files.ausseabed.gov.au/survey/MH370-MultibeamEchoSounder-MBES-SearchPhase-1-BackscatterGrids-30m-2017.zip` (583 MB, no login; one deflated COG). Raw dB values can be read point by point without it from the WMS layer `ausseabed:Southern_Indian_Ocean__MH370__Backscatter__30m_2017_OV` (GetFeatureInfo). Neither MH370 Phase 1 grid is on the AusSeabed WCS. |
| GA ArcGIS layer "MH370 Phase 2 contacts" | The 43 Class 1/2 contacts of the 2014-17 search, CC BY 4.0: `sources/sonar-contacts.md`. |

Licence: CC BY 4.0. Attribution asked for: "Source: Governments of Australia, Malaysia and the People's Republic of China,
2018. MH370 Phase 2 data."

## The 5 m zip, member by member

The outer zip holds four nested zips; each inner zip holds one GeoTIFF (deflated) and `metadata.txt`. Because the inner
GeoTIFF is deflate-compressed inside the zip, it cannot be read by range requests in place; it has to be streamed out
once. `node src/sonar-scan.js fetch` does that straight from the remote zip (no zip stored), in about 6 minutes on this
connection.

| Member (inner zip) | Zipped | GeoTIFF on disk | Pixels | Pixel size | Extent (lon, lat) | Type / no-data |
|---|---|---|---|---|---|---|
| Deep Tow Side Scan Sonar 2014-2016 5m | 4,196.8 MB (stored) | `Deep_Tow_Side_Scan_Sonar_2014-2016_5m_Unknown_cog.tif`, 4.23 GB | 195,122 x 156,384 | 5.56e-5 x 4.65e-5 deg (about 5.0 x 5.2 m) | 85.09-95.94 E, 40.09-32.81 S | uint8, no-data 0 |
| Autonomous Underwater Vehicle Side Scan Sonar 2015-2017 5m | 714.5 MB (deflated) | `Autonomous_Underwater_Vehicle_Side_Scan_Sonar_2015-2017_5m_Unknown_cog.tif`, 0.75 GB | 185,000 x 152,585 | 5.56e-5 x 4.50e-5 deg (about 5.0 x 5.0 m) | 86.02-96.31 E, 39.67-32.81 S | uint8, 0 outside data |
| GoPhoenix Synthetic Aperture Sonar 2014-2015 5m | 668.1 MB (stored) | `GoPhoenix_Synthetic_Aperture_Sonar_2014-2015_5m_Unknown_cog.tif`, 0.68 GB | 57,922 x 57,020 | 5.41e-5 x 4.51e-5 deg (about 5.0 x 5.0 m) | 92.71-95.85 E, 35.28-32.71 S | uint16 (values 0-255), 0 outside data |
| DHJ Synthetic Aperture Sonar 2016 5m | 162.4 MB (deflated) | `DHJ_Synthetic_Aperture_Sonar_2016_5m_Unknown_cog.tif`, 0.20 GB | 135,439 x 98,355 | 4.94e-5 deg square (about 4.5 x 5.5 m) | 88.68-95.38 E, 37.90-33.04 S (sparse inside) | uint16, no-data 256 |

All four: EPSG:4326 (WGS 84 lat/lon), Cloud-Optimised GeoTIFF, deflate, 512 x 512 internal tiles, 6 levels (full + 5
overviews). The bounding boxes are the extents of the rasters; most of each raster is no-data outside the swaths.

### Display convention (polarity): important for anyone using these files

Checked on the two known shipwrecks and the coal field next to IOS-002 (`sources/sonar-scan.md`):

- **Deep-tow and AUV side-scan (8-bit): low values are strong echoes**, high values weak echoes and acoustic shadow (the
  old paper-record convention). The iron wreck IOS-002 is a cluster of values 22-100 on a background of about 210; the
  deep-tow nadir seams (weak echo) are thin high-value lines.
- **SAS (16-bit, values 0-255): normal convention**, high values are strong echoes (rock faces are bright, shadows dark).
- GA's own AusSeabed WMS names agree: the side-scan layers are called `MH370_Phase_2_Sonar_Imagery_Backscatter_Inverse_…`
  (deep tow, AUV), the SAS layers `…_Backscatter_Wide_…`.

### What 5 m means

- A 5 m pixel is an average over 25 m² of seabed, resampled from 0.1-1 m source data. A 1-5 m object is at most one pixel
  and only shows if it is very strong compared with the seabed around it. Shadows of objects a few metres high are a few
  pixels long at most (towfish about 100-150 m above the seabed, ranges up to about 1,250 m).
- Large or strongly reflecting things do show: the 75 m iron ship IOS-002 is a clear 80 m streak; the scattered wooden
  wreck IOS-001 shows as a 260 x 160 m patch of raised echo with a shadow.
- The AUV mosaic is a patchwork of short survey lines with strong level jumps between lines and dark nadir strips;
  at IOS-002 the ship is barely separable from those jumps.

## Other public facts used

- **Positive controls (positions published):** WA Museum Report No. 322 (Anderson 2018), "Maritime archaeological analysis
  of two historic shipwrecks located during the MH370 aircraft search":
  - IOS-001, found by deep-tow side-scan on 19 May 2015, "a cluster of small sonar targets", **37°40'18"S 89°23'05"E**,
    3,900 m (the report also prints "37°40'S 89°02'E" further on; the 5 m mosaic confirms the first figure).
  - IOS-002, found 19 December 2015, iron sailing ship 75 m overall, upright, **37°53'28"S 88°59'14"E**, 3,732 m, with a coal
    field (HH0009A, about 700 x 350 m) 700 m SE.
  - Two more wrecks (March and October 2016) were "late 20th century motorised fishing trawlers"; no positions are public.
- **Contact counts (no positions):** ATSB fact sheet "MH370: Sonar contacts" (2016): over 400 category-3 contacts, over 20
  category-2, and two category-1 (a rock field and the wooden wreck).
- **GA 2022 review** (ATSB/GA, *MH370 Data Review – Final Report*, 8 March 2022): 40 NM around 33.177°S 95.3°E; about
  4,900 km² of Phase 2 high-resolution data (Go Phoenix SAS 10 cm, 81,100 files; MBES backscatter 1 m; Fugro Equator SSS)
  reviewed visually with GIS and SonarWiz; 11 new contacts (8 geological, 3 possibly man-made, each isolated), plus 4
  dismissed as noise; **contacts listed only by sonar line name, no positions**; 72.79 km² of holidays and LPD areas.
  The ATSB copy of the PDF blocks scripted downloads; a copy is in the Wayback Machine.
