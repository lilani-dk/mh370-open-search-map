# Map aids: depth contours, latitude on the 7th arc, undersea feature names, day and night

*Frederik Lilani and Claude, 7 December 2026.*

Four layers in the "Map aids" group (with the lat / lon grid) that help to read the map. They add no finding of their own:
each one draws published data or a standard calculation. All are off by default.

## Seabed depth contours (`layers/depth-contours.geojson`)

- **Data:** ETOPO 2022 v1, 15 arc-second surface elevation (NOAA National Centers for Environmental Information, 2022,
  doi:10.25921/fd45-gt74). Public domain. In the open ocean ETOPO 2022 is built from the GEBCO grid (GEBCO Compilation
  Group), which holds the multibeam surveys of the 2014-17 search. These are the same tiles the Globe view's seabed uses
  (`src/terrain.js`).
- **Area:** 45°S to 15°N, 75 to 120°E: the flight from Malaysia, the 7th arc and every search area.
- **Method** (`src/depth-contours.js`): the 15″ grid averaged to 1′ (about 1.8 km), smoothed with a 3 × 3 mean, then
  contoured every 500 m (d3-contour, marching squares). Pieces that run along the edge of the area are cut off, closed
  rings under about 5 km across are left out, and the lines are simplified to about 300 m. Land counts as 0 m, so the coast
  is not drawn as a contour.
- **On the map:** 1,000 m lines solid, 500 m lines dashed from zoom 8 (the zoomed-out copy has the 1,000 m lines only;
  `src/build-web.js` simplifies each copy with the "web" settings in the file). Depths are written along the lines.
- **Limits:** a 1′ grid smooths small seamounts, canyons and steep slopes. For the sonar-scale seabed of the 2014-17
  search, see Geoscience Australia's 150 m and 40 m grids (the globe uses the 150 m grid there).

## Latitude along the 7th arc (no file)

Drawn in the browser from `layers/arc7.geojson`, feature `arc7-atsb-reference`: the ATSB reference arc, BTO 18,400 µs at
40,000 ft, 00:19:29 UTC (the solid line of "The 7th arc, three versions"). Ticks every 5°, 2°, 1°, 30′, 15′, 10′, 5′, 2′ or
1′ of latitude, the finest that stays at least ~24 px apart on the screen; the latitude is written at the ticks that have
room. The sea-level and IG 2020 arcs lie a few km away (see the arc layer), so the latitude of a point on those arcs is
close to, but not exactly, the tick beside it.

## Undersea feature names (`layers/undersea-features.geojson`)

- **Data:** the IHO-IOC GEBCO Gazetteer of Undersea Feature Names, the official list of names approved by the GEBCO
  Sub-Committee on Undersea Feature Names (SCUFN). The database is hosted by NOAA NCEI
  (https://www.ngdc.noaa.gov/gazetteer/); `src/undersea-names.js` downloads all approved names through its export
  (`/api/v1/feature-export`, JSON) and keeps the raw copy in `data/gazetteer/`.
- **Terms:** GEBCO asks that this citation is included when the gazetteer's data are used or reproduced:
  **"IHO-IOC GEBCO Gazetteer of Undersea Feature Names, www.gebco.net"**
  (https://www.gebco.net/data-products/undersea-feature-names). It is shown in every name's popup. No other conditions are
  published for it.
- **Area:** every approved name whose label point lies inside the map's region (70°S to 62°N; longitudes from 110°W round
  to 280°E, so Pacific names east of 180° are drawn there). 5,034 names on 6 December 2026.
- **Kept as published:** the name and its generic term (shown together, e.g. "Broken Ridge"), the gazetteer's label point,
  its outline or line where it has one, the depths, the size and the SCUFN meeting that approved it. Nothing is added or
  renamed. The naming history stays in the raw copy.
- **On the map:** names in italics, the largest features first; a name shows once its feature is about 40 px across on the
  screen (by its outline, or by its kind if it has none) and where it does not cover another label. Outlines from zoom 8.

## Day and night (no file)

The night side of the Earth at the time on the time slider; with the slider on "all dates", 00:19 UTC on 8 March 2014,
the last satellite log-on. The point under the sun comes from the Astronomical Almanac's low-precision solar coordinates (the
sun's ecliptic longitude, its declination and Greenwich mean sidereal time from the days since J2000.0; about 0.01° from
1950 to 2050). For 00:19 UTC on 8 March 2014 this gives the sun overhead at 5.00°S, 177.98°E. Night is where the sun is below the horizon (more than 90° from that point, without refraction); the darker
part is where it is more than 6° below (after civil twilight). On the time slider's day stops the time is 23:59 UTC.
The Globe view shows the same moment with CesiumJS's own sunlight.

