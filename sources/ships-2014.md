# Ships near the 7th arc after MH370 came down (March-April 2014)

**Question.** Which ships were close to the 7th arc in the days and weeks after 00:19 UTC on 8 March 2014, close enough to have
seen floating debris or a fuel slick, and were they in the right place for it? The official surface search did not reach the
southern Indian Ocean until 18 March, and searched mostly far south-west and later north of where the underwater search
ended up. Ships that happened to be there in the first days were never part of it.

## Data

- **Ships:** Global Fishing Watch (GFW) AIS events API v3, 1 March to 30 April 2014, box 78-115°E, 15-45°S: fishing events,
  loitering (slow movement), encounters, AIS gaps and port visits (`src/ships-2014.js` -> `sources/ships-2014.json`, 2,425
  events). GFW's full-position service ("4wings presence") has been paused since November 2026, so ships appear only where
  they fished or moved slowly, not their full routes.
- **Coverage warning:** AIS far from land depends on satellites; in 2014 there were few, so many ships left no trace here.
  An empty stretch of ocean in this layer does not mean nobody was there.
- **Drift:** the same open model as `sources/drift.md` (OSCAR currents, MERRA-2 wind, eddy random walk), forward from the
  ATSB reference 7th arc at 00:19 UTC, 30-40°S every 0.25°, 30 km either side, 600 particles per start (windage 0.5, 1 and
  1.5 %), 3-hour steps, 40 days (`src/ships-drift.js`). For each ship event: the share of particles from each start latitude
  within R km of the ship while the event lasted (±3 h). R = 20 km in the main run; 10 km, 50 km and another random seed as
  checks (`sources/ships-drift*.json`).

## What we found

34 ships have events within 600 km of the arc between 8 March and 30 April 2014. Two stand out.

**XUE LONG** (Chinese research icebreaker, MMSI 412863000). AIS shows it moving slowly for about **25 hours, from 12 March
04:14 to 13 March 05:11 UTC, at 34.84°S 92.98°E, 10 km from the 7th arc**: 4 to 5 days after the crash, while the search
was still in the South China Sea and the Strait of Malacca. It was on its way from the Antarctic to Fremantle, where it
arrived about a week later and was then sent to join the search ([China Daily, 21 March 2014](https://covid-19.chinadaily.com.cn/usa/world/2014-03/21/content_17368704.htm)).
In the drift model, if MH370 ended at **34.75-35.0°S**, 10 % (10 km), 23 % (20 km) or 69 % (50 km) of the floating debris
was near the ship during those hours. A different random seed gives 24 % (20 km). Why the ship went slowly there is not
known to us (a research station on the way home is one possibility). We know of no published report from the ship about
debris on 12-13 March.

**ORYONG NO801** (Korean tuna longliner, 47.5 m, call sign DTBU7, owner Sajo Industries Co., Ltd., Seoul:
[WCPFC record 2165](https://vessels.wcpfc.int/vessel/2165), [CCSBT record 4493](https://www.ccsbt.org/vessel/4493)).
It came south from 27°S on 7 March, crossed the area 30-31°S on 9-11 March, and from **13 to 19 March fished at
35.3-36.2°S, 91.8-93.7°E, partly inside our suggested search area** (35.25-36.18°S, 92.51-93.59°E;
`sources/suggestion.md`). On **14 March, 6.4 days after the crash**, at 35.89°S 91.82°E (6 km from the arc), the drift
model puts 2 % (10 km), 7 % (20 km) or 38 % (50 km) of the debris from **35.75°S** near it, the same latitude as our
suggested point (35.73°S); the other seed gives 7 %. A longliner hauls lines for hours a day with crew on deck. We know of no
report from this ship and no sign it was ever asked.

Other ships near the arc in the first weeks (Japanese, Korean and Taiwanese longliners; in late March and April the search
ships themselves) came later, when the debris had spread; their matches are 0-4 % and are in the layer's popups.

## What it means, and what it does not

- This does **not** say where MH370 is. It says two ships were, by chance, in places where the debris would have been if
  the aircraft ended at about 34.75-35°S (XUE LONG) or about 35.75°S (ORYONG NO801), and that both crossed those places
  before anyone was looking there.
- Seeing debris needs daylight, calm enough seas and someone looking; nobody on board knew to look. A "no" from either ship
  would weaken those latitudes only a little. A "yes" (a log entry, a photo, a crew memory) would be new evidence.
- The drift model was tested against 335 drifting buoys: it has real but modest skill over weeks (`sources/drift.md`).
  Over 4-6 days the errors are smaller, but tens of km are normal.

## What could be done

1. Ask Sajo Industries (owner of ORYONG NO801) whether the ship's logbooks or crew noted anything floating on 13-19 March
   2014, and whether the ship ever reported to Korean or Australian authorities.
2. Ask the Polar Research Institute of China whether XUE LONG's log or science records from 12-13 March 2014 (CHINARE-30
   return voyage) mention debris, oil or anything unusual, and why the ship went slowly there.
3. When GFW's full-position service returns, re-run `src/ships-2014.js` with full tracks: more ships and the routes
   between events.

## A possible witness from AMSA's archive (added 1 January 2027)

GitHub issue #7 (Nekoo1107) found one ship in AMSA's public, anonymised vessel tracking archive for March 2014 that was
crossing the 7th arc near the time of the last satellite signal. I checked it against the AMSA file myself
(`src/amsa-2014.mjs`, which reads only this ship's rows over HTTP and writes `sources/amsa-2014-ship.json`):

- craft ID 252872945, type "Cargo ship - All", 292 x 45 m, draught 17.4 m (loaded); sailing west along about 37°S;
- reported 7 March 21:23:15 UTC at 36.94665°S 90.57885°E (8.5 kn) and 8 March 03:15:06 UTC at 36.93567°S 89.6475°E
  (7.7 kn), with no report in the 5.9 hours between;
- interpolated at 00:19:29 UTC: 36.941°S 90.111°E, 1.9 km from the 7th arc (ATSB reference), if it held course and
  speed through the gap.

The map shows its reported positions (7 March 13:14 to 8 March 05:33 UTC) in yellow and the interpolated 00:19 position
as a hollow dashed circle. It is a possible witness, not evidence: as far as anyone has said, it was never asked, and
the archive hides ship names on purpose. Issue #7 suggests asking AMSA to forward one question to the owner. Its other
figures (cloud, sunrise, chance of the aircraft within 20 km, the debris-lookout estimate) are the contributor's and
were not rechecked here. The one other ship in the archive within 35-39°S 88-92°E that night (craft 1855428429,
180 x 30 m, eastbound along 37.9°S) was about 185 km from the arc at 00:19, by the same interpolation, and is not shown.

Data: AMSA and IMOS, *Australian Search and Rescue Region: Vessel Tracking - Aggregated data product (2012 - ongoing)*,
file `cts_srr_03_2014_thinned_pt`,
https://catalogue-imos.aodn.org.au/geonetwork/srv/api/records/2a5739e7-0cb8-444a-b83b-b2bc841b0ce8, CC BY-NC 4.0.
Script dependencies: `npm i hyparquet hyparquet-compressors`.

## Reproduce

```
node src/ships-2014.js
node src/ships-drift.js
SHIPS_DRIFT_CFG='{"R_KM":10}' SHIPS_DRIFT_OUT=ships-drift-r10.json node src/ships-drift.js
SHIPS_DRIFT_CFG='{"R_KM":50}' SHIPS_DRIFT_OUT=ships-drift-r50.json node src/ships-drift.js
SHIPS_DRIFT_CFG='{"seed":777}' SHIPS_DRIFT_OUT=ships-drift-s777.json node src/ships-drift.js
node src/amsa-2014.mjs
node src/ships-layer.js && node src/build-web.js
```
Needs a GFW API token (free) and the OSCAR and MERRA-2 files from `sources/drift.md`.
