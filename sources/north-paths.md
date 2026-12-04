# What if MH370 went north? (timing only)

The owner's question (4 December 2026): suppose the aircraft turned north after it left radar, and the data that says
"south" is wrong. Where on the arcs would it have been, and which way would it have flown?

**Short answer:** the satellite *timing* (BTO, the arcs) alone also fits a northern route, though less well than the
southern one. The northern route runs up the Bay of Bengal, over Bangladesh / eastern India, Nepal and western Tibet, and ends in
southern Kazakhstan at 00:19 UTC. It is the satellite *frequency* (BFO), the radar silence and the debris that rule it
out. The map layer **"If it went north (timing only)"** shows it, off by default.

## Method

`src/north-paths.js`, on the same flight model as the main route fit (`src/flight-paths.js`, `sources/flight-paths.md`):

- from the last radar point (18:22 UTC), one turn at any time between 18:25:30 and 19:30, then a steady autopilot mode
  (LNAV great circle, constant true track, constant magnetic track or constant magnetic heading) at constant speed;
- the new track may point anywhere from west-north-west through north to east-north-east (280-430°);
- fitted to the 7 BTO timings only: the BFO is given no weight on purpose; FL350, no wind (the ERA5 winds here
  cover only the southern Indian Ocean);
- a grid search, then a simplex refinement of the best starts, per mode;
- for a fair comparison, the same timing-only fit pointing south (150-215°), `node src/north-paths.js --south`.

## Results

| Mode | Turn (UTC) | Track | Speed (kt) | χ² (BTO) | 00:19 UTC |
|---|---|---|---|---|---|
| LNAV | 18:40:33 | 337.7° | 430 | 19.95 | 44.28°N, 73.7°E |
| LNAV | 18:53:53 | 340.7° | 424 | 24.1 | 43.57°N, 76.91°E |
| CTT | 18:43:29 | 338.9° | 408 | 25.48 | 43.36°N, 78.03°E |
| CMT | 18:43:38 | 340.6° | 398 | 27.29 | 42.91°N, 79.67°E |
| CMH | 18:43:38 | 340.6° | 398 | 27.29 | 42.91°N, 79.67°E |

The same fit pointing south: best χ² **11** (LNAV, turn 18:44:53, track 184°, 479 kt, ending 36.69°S, 90.69°E).
So the timing alone already prefers the south: χ² 19.95 against 11 on 7 timings with 4 fitted numbers. Both are high
because there is no wind in this fit, so the gap is a hint, not proof; the timing alone does not rule the north out.

Where the best northern and southern fits meet each arc (residuals: BTO in µs, data scatter about 29 µs; BFO in Hz,
data scatter about 7 Hz, *not fitted*):

| Handshake | North | BTO | BFO | South | BTO | BFO |
|---|---|---|---|---|---|---|
| 19:41:03 | 14.46°N, 91.03°E | -42 | 73 | 0.19°N, 93.65°E | -29 | -7 |
| 20:41:05 | 21.05°N, 88.04°E | 70 | 63 | 7.76°S, 93.1°E | 45 | 1 |
| 21:41:27 | 27.62°N, 84.77°E | 30 | 31 | 15.76°S, 92.52°E | 28 | 0 |
| 22:41:22 | 34.05°N, 81.11°E | -89 | -12 | 23.7°S, 91.9°E | -66 | -1 |
| 00:11:00 | 43.41°N, 74.43°E | 16 | -75 | 35.57°S, 90.81°E | 11 | 0 |
| 00:19:29 | 44.28°N, 73.7°E | 65 | (descent) | 36.69°S, 90.69°E | 52 | (descent) |

## Why it is ruled out

1. **The frequency (BFO).** With the timing fixed, the northern route misses the measured frequency by 31-73 Hz at
   19:41-21:41 and 75 Hz at 00:11; the southern route stays within 7 Hz. A northbound aircraft moving away from the
   satellite (over the equator at 64.5°E) would shift the frequency the other way. This is the evidence Inmarsat and
   the ATSB used in March 2014 to choose the south.
2. **Radar.** The route crosses the Bay of Bengal coast, India, Nepal, China and Kazakhstan, all with military radar.
   No country reported an unidentified aircraft (see the layers "Radars around the route" and "Airspace borders").
3. **Debris.** 19 pieces confirmed or likely from MH370 washed up in the western Indian Ocean (Réunion, Mozambique,
   Madagascar, Mauritius, Tanzania, South Africa) from July 2015. They cannot have come from Central Asia.

## Airports on the way

`src/north-airports.js` (layer "If it went north: airports on the way", off by default). From **OurAirports** (public
domain, https://ourairports.com/data/): open airports and strips whose longest runway is at least 1,830 m (6,000 ft; a
777-200ER can just about land on that, lightly loaded), within 100 km of any of the northern fits after the turn, or within
185 km (about 100 NM, a glide from FL350 without engines) of where the best fit runs out of fuel at 00:19 UTC. "Passed"
is read off the best fit, linear between its handshake positions; the distance is to the best fit.

| Passed (UTC) | Airport | Runway | Height | km from route | Glide range |
|---|---|---|---|---|---|
| 19:41 | Car Nicobar Air Force Base (VOCX / CBD) | 2,717 m | 2 m | 47 |  |
| 19:41 | Veer Savarkar International Airport / INS Utkrosh (VOPB / IXZ) | 3,290 m | 4 m | 49 |  |
| 20:53 | Kharagpur Airport / Kalaikunda Air Force Station (VEDX) | 2,743 m | 61 m | 20 |  |
| 20:52 | Netaji Subhash Chandra Bose International Airport (VECC / CCU) | 3,633 m | 5 m | 110 |  |
| 20:53 | Barrackpore Air Force Station (VEPI) | 1,864 m | 5 m | 107 |  |
| 21:01 | Panagarh Air Force Station (VEPH) | 2,743 m | 73 m | 51 |  |
| 21:03 | Kazi Nazrul Islam Airport (VEDG / RDP) | 2,800 m | 91 m | 41 |  |
| 21:25 | Jay Prakash Narayan Airport (VEPT / PAT) | 1,954 m | 52 m | 67 |  |
| 21:19 | Purnea Airport (VEPU) | 2,652 m | 39 m | 153 |  |
| 21:27 | Darbhanga Airport (VEDH / DBR) | 2,743 m | 48 m | 37 |  |
| 21:40 | Tribhuvan International Airport (VNKT / KTM) | 3,350 m | 1,338 m | 56 |  |
| 21:48 | Pokhara International Airport (VNPR / PHH) | 2,500 m | 791 m | 40 |  |
| 23:00 | Yutian Wanfang Airport (ZWYT / YTW) | 3,200 m | 1,442 m | 193 |  |
| 23:07 | Hotan Airport (ZWTN / HTN) | 3,200 m | 1,424 m | 53 |  |
| 23:25 | Shache Airport (ZWSC / QSZ) | 3,000 m | 1,290 m | 100 |  |
| 23:31 | Tumxuk Tangwangcheng Airport (ZWTS / TWC) | 2,600 m | 1,087 m | 153 |  |
| 23:29 | Aral Tarim Airport (ZWAL / ACF) | 2,800 m |  | 334 |  |
| 23:37 | Aksu Hongqipo Airport (ZWAK / AKU) | 2,400 m | 1,163 m | 303 |  |
| 23:51 | Naryn Airport (UCFN) | 2,145 m | 2,133 m | 8 |  |
| 23:52 | Karakol International Airport (UCFK / IKG) | 2,500 m | 1,704 m | 230 |  |
| 23:58 | Issyk-Kul International Airport (UCFL / IKU) | 3,800 m | 1,654 m | 112 |  |
| 00:05 | Kant Air Base (UAFW) | 2,700 m | 777 m | 3 | 184 km |
| 00:13 | Lugovoy Airport (UA36) | 3,000 m | 649 m | 143 | 165 km |
| 00:08 | Manas International Airport (UCFM / BSZ) | 4,200 m | 627 m | 17 | 149 km |
| 00:02 | Almaty International Airport (UAAA / ALA) | 4,500 m | 681 m | 179 |  |

There are no qualifying runways in western Tibet between about 22:00 and 23:00 UTC. At the end the best route passes
within 20 km of Bishkek (Manas International, 4,200 m runway, and Kant Air Base). No airport on the way reported an
unknown aircraft, and nothing has ever been found in Central Asia.

## Files

- `src/north-paths.js` (the fit), `sources/north-paths.json` (all fits with positions and residuals at every handshake,
  and `south_reference`), `layers/north-paths.geojson` (the layer: every northern fit as a dashed line, the best one bolder,
  and the best fit's position at handshakes 2-7), `src/north-airports.js` -> `layers/north-airports.geojson`.
