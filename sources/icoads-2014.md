# Ship weather reports near the 7th arc, 7-11 March 2014 (ICOADS)

*Built 3 December 2026 by `node src/icoads-2014.js` -> `sources/icoads-2014.json`. Data: ICOADS R3.1.0, IMMA1 format, March
2014 (NOAA NCEI, public domain). Context, not a finding. Nothing on the map changes.*

**Question.** `ships-2014.md` used AIS, which in 2014 saw few ships far from land. ICOADS collects the weather reports that
volunteer ships send every 3-6 hours, each with a position. Did any reporting ship pass close to the 7th arc in the first
days, in daylight, and so could have seen debris? And what were the wind and sea like?

**Data.** All ship reports (platform types 0-5; buoys left out) from 15-45°S, 78-115°E between 18:00 UTC on 7 March and 00:00
UTC on 11 March 2014. There are 38 reports from 8 ships. Over the same period, 3,333 reports came from drifting buoys, which give
pressure and sea temperature but no sightings.

| Ship (call sign) | Closest to the arc | When (UTC) | Arc latitude | Local time | Wind | Wind waves | Visibility |
|---|---|---|---|---|---|---|---|
| MGRX9 | 44-49 km | 10 March 09:00-14:00 (crossed the arc about 11-12 UTC) | 21.6-21.8°S | 15.9-20.9 h | 12-13 m/s | 3 m | 20 km |
| MCUV3 | 48 km | 9 March 22:00 | 22.6°S | 04:54 (night) | 11 m/s | 1.5 m | 10 km |
| A8CB4 | 192 km | 10 March 00:00 | 14.9°S | 07:12 | 7 m/s | 0.5 m | 20 km |
| 9KWH | 289 km | 10 March 06:00 | 19.4°S | 12:48 | 9 m/s | | 10 km |
| ZCDN2, PCCL, OZGQ2, VNAH | 800-1,540 km | | | | | | |

**What follows:**

- **No reporting ship came near the arc south of 23°S in the first three days.** That is the part of the arc where every
  current model puts the end. ICOADS adds no witness to the AIS findings for 30-40°S (`ships-2014.md`: XUE LONG, 12-13 March).
- **One ship, MGRX9, crossed the arc at about 21.7°S on 10 March, 2.4 days after the end.** It was 49 km away in the afternoon
  and crossed at dusk, sailing south-east with a 12-13 m/s wind and 3 m waves. Floating debris would hardly be visible from a
  bridge in that sea unless the ship passed within a few hundred metres. The arc there carries little weight in any model here
  (`arc-likelihood.md`, `candidates.md`), so this is not a lead worth chasing.
- **Weather.** Every ship within 600 km of the arc reported 9-13 m/s winds and 1.5-3.5 m wind waves on 8-10 March. Those are
  ordinary trade-wind conditions, and they make spotting debris hard. This agrees with `sea-state.md`.

## Limits

- ICOADS holds only ships in the voluntary observing scheme, a small share of the traffic. Fishing vessels rarely report.
- Some call signs are masked. A ship's name is not looked up here.
- Positions are reported to 0.1°, about 10 km.
