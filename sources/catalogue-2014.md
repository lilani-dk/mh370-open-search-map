# High-resolution satellite pictures near the 7th arc, March-April 2014: what the free public catalogues show

**Question.** Did any commercial or government high-resolution satellite take a picture near the end point while surface
debris was still close to it, **8-20 March 2014**? The check uses catalogue metadata only. Nothing was bought or ordered, and no
agency was asked anything. We only read what free catalogues show without paying.

**Area.** The ATSB reference 7th arc (`layers/arc7.geojson`, `arc7-atsb-reference`) from 30°S to 40°S, ±150 km, plus the
**drift back-track box 33-38°S, 88-97°E**. That box is where our drift and CSIRO's point back to from the French Pléiades and
Italian COSMO-SkyMed objects (`sources/sightings.md`). Every catalogue was queried for 8 March to 29 April. The later dates are
kept as context, because debris was still afloat then.

## Answer

- **No footprint in any reachable public catalogue falls in the area between 8 and 20 March 2014.** None falls in the key box
  either. This holds for Airbus (Pléiades, SPOT-6/7), the Maxar archive held by NASA (WorldView-1/2, GeoEye-1, QuickBird,
  IKONOS), Landsat 7/8, RADARSAT-2 and the Copernicus contributing missions.
- The first public footprint on the arc band is a **RADARSAT-2 Wide Fine strip on 21 March at 12:35 UTC**. It covers only the
  far south end (39.2-40°S), about 12 hours after the window closes.
- From **28 March** the public catalogues fill up. That is the day the official search moved north towards 31-38°S. In total
  **48 footprints** touch the area between 21 March and 9 April, and **32 of them touch the key box**. All of them are after the
  window.
- **Every image we already know of from the window is missing from the public catalogues.** That includes the AMSA/DigitalGlobe
  WorldView-2 scene of 16 March, Gaofen-1 on 18 March, the French radar of ~21 March (COSMO-SkyMed), the four French Ministry of
  Defence Pléiades scenes of 23 March at 34.4-35.4°S 90.4-91.4°E, the Airbus "122 objects" scene of 23 March, THEOS on 24 March
  and the Japanese IGS image of 26 March. Government-tasked or restricted scenes do not show up in these catalogues. So "nothing
  public" does **not** mean "nothing was taken".

## Catalogues checked

Each catalogue first got a land **control** query with the same code: Paris, Shark Bay or Perth, March-April 2014. An empty sea
result therefore means "nothing listed", not "endpoint broken". Query box: 82-101°E, 28-43°S. Every footprint was then tested
against the arc band and the key box by sampling it every ~3 km.

| Catalogue | How | Control | Result in query box, 8 Mar-29 Apr 2014 |
|---|---|---|---|
| **Airbus OneAtlas** (Pléiades-1A/1B, SPOT-6/7 archive) | `POST search.foundation.api.oneatlas.airbus.com/api/v2/opensearch`, answers without a key; quicklooks also download without a key | Paris: 4 | 79 in the box for all dates; 65 in 8 Mar-29 Apr, **all from 21 Mar on**; 0 in 8-20 Mar. The other 14 are from July 2016 |
| **Maxar archive via NASA CSDA** (WorldView-1/2, GeoEye-1, QuickBird, IKONOS) | NASA CMR granule search, `provider=CSDA`, metadata without login | Shark Bay: 178 | 24, all WorldView-2 on 29 Mar and 1 Apr at ~28°S 96°E, outside the area. CSDA holds only the part of the Maxar archive that NASA licensed. It lacks the 16 March AMSA scene |
| Maxar Discover / Maxar API | `api.maxar.com/discovery/v1/search` | - | **No public access** (HTTP 401, needs an API key); not used |
| Maxar Open Data | public STAC `maxar-opendata` | - | No MH370 event; the oldest event is from 2015 |
| **Landsat 7/8** | USGS LandsatLook STAC (`landsat-c2l1`), cross-checked with Element84 Earth Search (`landsat-c2-l2`), no login | Perth: 12 | 5, all Landsat 8 coastal and island scenes, none in the area. Landsat does not image the open ocean |
| **RADARSAT-2** (Canada, EODMS raw archive) | CEOS/ESA FedEO OpenSearch, `parentIdentifier=Radarsat2RawProducts` | Paris: 13 | 51, **all from 21 Mar 12:34 UTC on**; 0 in 8-20 Mar. Each record has a public EODMS thumbnail |
| **Copernicus Contributing Missions** | Copernicus Data Space STAC `ccm-optical`, `ccm-sar` | Paris: 100 | 0 for any date in the box |
| ESA third-party missions ("full archive and tasking": Pléiades, SPOT-6/7, TerraSAR-X, COSMO-SkyMed, WorldView-1/2, GeoEye-1, QuickBird, RapidEye, KOMPSAT-2, RADARSAT-1/2, SPOT 1-5) | FedEO granule search per series | Paris: 0 for every series | **Collection-level only.** These are pointers to the providers, with no granules to search |
| TerraSAR-X / TanDEM-X (DLR EOWEB, Airbus archive) | FedEO, DLR series | HTTP 500 (DLR answers 403) | **No public access**; the Airbus TerraSAR-X archive needs an account |
| COSMO-SkyMed (e-GEOS / ASI) | e-GEOS catalogue | - | **No public access** (portal needs login; catalogue host did not answer) |
| Planet (RapidEye in 2014) | `api.planet.com` | - | **No public access** (HTTP 401, needs a key). CSDA's Planet holdings start June 2014 |
| JAXA | - | - | No high-resolution JAXA satellite was flying: ALOS ended in 2011, ALOS-2 launched 24 May 2014 |
| China (CRESDA, Gaofen-1), Thailand (GISTDA, THEOS), KOMPSAT (SI Imaging), UP42, SkyWatch, Apollo Image Hunter | - | - | Need an account or block scripts (Apollo answers 403). **Not checked** |

## Footprints in the area (all after the window)

48 footprints touch the area. 32 of them touch the key box, on these days:

| Day (UTC) | Mission, resolution | In key box | Cloud | Drift particles from 34.5-36.5°S inside |
|---|---|---|---|---|
| 21 Mar 12:35 | RADARSAT-2 Wide Fine, 8 m (3 strips, 39.2-40°S) | no | - | 0 % |
| 28 Mar 03:03-03:05 | SPOT-6, 1.5 m (3 strips, 93.5-95.7°E) | yes | 94-99.5 % | 0.1-1.2 % |
| 28, 29, 30 Mar | Pléiades-1B, 0.5 m (10 scenes, 95-96.8°E, 36.9-38.4°S) | yes | 100 % | 0 % |
| 29 Mar 12:04 | RADARSAT-2, 8 m (30-31°S) | no | - | 0 % |
| 30 Mar 22:47-22:49 | RADARSAT-2, 8 m (5 strips, 30-35°S) | 3 of 5 | - | up to 0.6 % |
| **31 Mar 03:30-03:32** | **SPOT-6, 1.5 m (4 strips across the arc at 36-38°S, 89-91.7°E)** | yes | **99.8 %** | **5-13 %** |
| 1 Apr | SPOT-6 (97°E); RADARSAT-2 (4 strips) | 3 of 5 | 99.9 % | up to 1 % |
| 2 Apr 03:16-03:44 | SPOT-6 (97°E); Pléiades-1B (96°E) | yes | 90-100 % | ~0 % |
| **2 Apr 23:00-23:01** | **RADARSAT-2 Wide Fine, 8 m, HH+HV (5 strips, 31-36.5°S along the arc)** | 4 of 5 | (radar) | **2-6 %** |
| 3 Apr 03:33 | Pléiades-1A (4 scenes, ~30°S) | no | 61-100 % | 0 % |
| 6, 9 Apr | RADARSAT-2 (~30°S) | no | - | 0 % |

The drift column is the share of the forward-drift particles (`src/surface-drift.js`) from arc starts 34.5-36.5°S that lie
inside the footprint at the acquisition time. That band is the one the Pléiades and COSMO objects point to. Only two
acquisitions held a real share of the modelled debris field:

- **SPOT-6 on 31 March**: 5-13 % per strip, but the catalogue gives **99.8 % cloud**.
- **RADARSAT-2 on 2 April at 23:00**: 2-6 % per strip, and radar sees through cloud.

Exact values, polygons, product IDs and quicklook URLs are in `sources/catalogue-2014.json`.

## What such an image could show

MH370 debris that was later found is mostly **0.3-2.5 m** across. The flaperon is about 2.7 x 1 m; most other pieces are under
1 m.

- **Pléiades (0.5 m product)** puts the flaperon at about 5 x 2 pixels. That is enough to detect it but not to identify it, as
  the Geoscience Australia analysis of the 23 March scenes found. Smaller pieces are at most 1-2 pixels. Whitecaps in the
  Roaring Forties look the same.
- **SPOT-6 (1.5 m pan)** puts the flaperon at about 2 x 1 pixels. In practice it sees only objects of 5 m or more, and only in
  clear sky. The 31 March strips are almost fully overcast.
- **RADARSAT-2 Wide Fine (~8 m)** cannot resolve a 1-3 m object. A strong corner reflector or metal could at best give a
  one-pixel bright return, which is indistinguishable from waves or small vessels in a high sea state. A fuel slick would be
  long gone by 2 April. Scenes like this are only useful for large objects or rafts (10 m and up) or for ruling out ships.
- **WorldView-2 (0.46 m)** or GeoEye-1 (0.41 m) would be the best sensors, but no public footprint for them lies in the area.

## What it means

- The free public record has **no picture of the area during 8-20 March**. This fits the history. Until about 17 March nobody
  was looking at the southern arc, the first southern tasking went to 43-45°S, and the search only moved north to 31-38°S on 28
  March.
- The images that would matter are exactly the ones that are **not** public. Those are the government-tasked scenes from 16-26
  March listed above, plus any DigitalGlobe or Airbus tasking for AMSA. They cannot be found or checked through a free
  catalogue.
- If anyone ever wants to go further, two public scenes come closest to the modelled debris field: **SPOT-6 on 31 March** (but
  overcast) and **RADARSAT-2 on 2 April** (too coarse for single pieces). Getting either one would mean buying or requesting it,
  which is outside this free, metadata-only check.

## Limits

- Public catalogues hold only what each operator chooses to list. Defence and government tasking is often left out. Airbus and
  CSDA are clearly incomplete for March 2014, because known scenes are missing.
- Airbus `acquisitionDate` is sometimes a later processing time. We take the acquisition time from the product identifier
  (`DS_PHR1B_YYYYMMDDhhmmss...`), which matches the solar time of the 10:30 orbit.
- For Pléiades the catalogue lists 0.7 m, which is the native ground sample distance. The delivered product is resampled to
  0.5 m, and the text uses that figure.
- Cloud cover comes from the catalogue. It is the operator's automatic estimate.
- The RADARSAT-2 resolution is the nominal value for the beam mode (Wide Fine ≈ 8 m). These are archived raw products. Their
  price and availability were not checked.
- The drift shares come from our open model (OSCAR currents plus MERRA-2 wind). Positions are daily, sampled around 00:19-03:00
  UTC and interpolated linearly.

## Reproduce

```
node src/catalogue-2014.js   -> sources/catalogue-2014.json, data/catalogue-2014-draft.geojson
```
The script needs no keys or accounts. It runs the control and area queries for Airbus OneAtlas, NASA CMR/CSDA, USGS LandsatLook
(plus Earth Search), Copernicus Data Space CCM and FedEO (RADARSAT-2 and the ESA series). It then intersects the footprints with
the arc band and the box and counts drift particles inside each footprint. The draft GeoJSON holds the two area outlines
(`layer: catalogue-2014-area`) and the 48 footprints in the area (`layer: catalogue-2014-footprint`). It is not yet wired into the
map.
