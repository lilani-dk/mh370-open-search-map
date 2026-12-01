# What could be seen on the morning of 8 March 2014 (test 2)

**Question.** Along the 7th arc, 20-40°S, how much of the sea surface could a satellite actually see around the end of flight
(~00:19 UTC) and at the first MODIS passes, and was the wind in the range where a radar satellite could have seen a slick?
This does not look for the aircraft; it maps where looking was possible at all.

## Data

- **MTSAT-2 10.8 µm** (JMA, 145°E), Chiba University CEReS gridded archive, free FTP (same files as `sources/heat-2014.md`).
  Scans passing the arc at about 00:21-00:25 (file 00:14), 00:50-00:54 (00:32), 04:50-04:54 (04:32) and 07:50-07:54 (07:32) UTC.
- **MODIS cloud mask** MOD35_L2 (Terra) and MYD35_L2 (Aqua), collection 6.1, 1 km, NASA LAADS DAAC, through its OPeNDAP server
  (subset: first mask byte, latitude, longitude, solar and sensor zenith), free NASA Earthdata login. Granules over the arc on
  8 March: Terra **03:00, 03:05** (20-35°S) and **04:40, 04:45** (35-40°S); Aqua **07:20, 07:25** (20-37°S) and 08:55-09:05
  (the far south end). The often-quoted "Terra 04:45" image covers only the southern part of the arc; north of ~35°S Terra
  passed at 03:00-03:05.
- **MERRA-2** hourly means, NASA GES DISC through OPeNDAP: tavg1_2d_rad_Nx **CLDTOT** (total cloud fraction) and
  tavg1_2d_slv_Nx **U10M/V10M** (10 m wind) for 8 March 2014. The 00:00-01:00 UTC wind is identical to the 6-hourly file
  `data/merra/20140308.nc4` used by `src/drift.js` (checked: maximum difference 0).

## Method (`src/visibility-2014.js`)

For every 0.25° of arc latitude (ATSB reference arc), the pixels within ±50 km of the arc (and ±150 km):
- **MTSAT-2 cloud:** a pixel counts as clear when its 10.8 µm temperature is within 2 K of the warmest value seen there in all
  78 downloaded MTSAT-2 images (1-16 March), i.e. close to the sea temperature; otherwise cloudy.
- **MODIS cloud:** "cloudy" = mask says cloudy or uncertain; "clear" = probably or confidently clear; undetermined pixels are
  left out. Geolocation interpolated from the 5 km grid to each 1 km pixel. The time is the granule that covered most of the
  ±50 km band in that bin.
- **MERRA-2:** CLDTOT and wind speed averaged over 25 points spread through each band cell, for the hour 00:00-01:00 UTC and
  for the hour of the Terra and Aqua granules.
- **Radar slick window:** a slick can show on SAR only when the wind is roughly 2-10 m/s (calmer: the whole sea is dark; windier:
  waves break the film).

## Results (`sources/visibility-2014.json`; map draft `data/visibility-2014-draft.geojson`)

Mean cloud fraction in the ±50 km band:

| Arc | MTSAT-2 ~00:23 | MTSAT-2 ~00:52 | MERRA-2 00-01 UTC | MODIS Terra (03:00-04:45) | MODIS Aqua (07:20-07:25) | Wind 00:30 UTC |
|---|---|---|---|---|---|---|
| 20-25°S | 54 % | 50 % | 48 % | 87 % | 95 % | 6.5-7.7 m/s |
| 25-30°S | 100 % | 100 % | 84 % | 87 % | 74 % | 6.0-8.0 m/s |
| 30-35°S | 100 % | 100 % | 80 % | 99 % | 76 % | 6.1-7.7 m/s |
| 35-40°S | 100 % | 100 % | 95 % | 95 % | 90 % | 6.5-7.4 m/s |
| 20-40°S | 88 % | 87 % | 77 % | 92 % | 83 % | 6.0-8.0 m/s |

- **Around the end of flight, the arc south of about 25°S was completely overcast** in the MTSAT-2 infrared: 63 of the 81
  quarter-degree cells were 100 % cloudy at 00:23. Only 20-25°S had broken cloud (about half clear). MERRA-2 agrees on the
  pattern (more cloud further south), with somewhat lower values, as a model would.
- **This matches what others saw.** Ulich (Addendum 4) described a cloud deck at 31-38°S in the Elektro-L images.
- **The first polar passes saw little sea.** Terra (03:00-04:45 UTC) found 87-99 % cloud along the arc; Aqua (07:20-07:25)
  74-95 %. The clearest patches were at about 33-35°S in the Aqua pass (e.g. 34°S: 39 % cloud), several hours after the end of
  flight.
- **Wind: 6-8 m/s along the whole arc at 00:30 UTC** (4.9-8.9 m/s at the Terra and Aqua hours). That is inside the 2-10 m/s
  window in every cell, so a radar satellite could in principle have seen a slick. In practice no radar (SAR) image of the arc
  was taken that day (see `reports/MH370 satellite sensor coverage.md`), and a slick from a near-empty aircraft would be small.

For the map: each ±50 km quarter-degree cell has the cloud fractions, the pass times, the wind and a one-line summary
(`data/visibility-2014-draft.geojson`, layer name `visibility-2014`, 81 cells). It is a draft for the owner and is not in
`layers/` or the map.

## Limits

- **The three cloud sources disagree in detail.** MTSAT-2 infrared misses low cloud whose top is within ~2 K of the sea
  (its fraction is a lower bound in that sense) but at 51-76° viewing angles it also sees mostly the sides of clouds, which makes
  partly cloudy scenes look more cloudy. The MODIS mask here counts "uncertain" as cloudy, so it leans high (at 20°S MODIS says
  85 % while MTSAT-2 says 3 %, at a different time). MERRA-2 CLDTOT is a model value for a ~50 km box, not an observation.
- MTSAT-2's clear reference is the warmest value over two weeks; daytime images can be slightly warmer (sea-surface warming),
  which makes the clear test a little stricter.
- One value per cell and time; the MODIS times are granule start times (5-minute granules).
- The radar window (2-10 m/s) is a rule of thumb; real slick visibility also depends on slick thickness, radar band and angle.

Run: `node src/visibility-2014.js` (needs `data/mtsat2/raw`, `data/modis35`, `data/merra-rad`, `data/merra-hourly`;
downloads described above, through the logged-in Earthdata browser session as for `data/merra`).
