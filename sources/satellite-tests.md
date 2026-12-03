# Two satellite tests: ship lights and contrails

*Frederik Lilani and Claude, 30 November 2026. Both use free, public satellite archives.*

## 1. Where Ocean Infinity searched in 2025–26, seen from space

No map of the 7,571 km² Ocean Infinity searched in 2025–26 has been published. Ships at sea carry bright lights, and the VIIRS
instrument on the Suomi NPP satellite photographs the night side of the Earth every day. The Earth Observation Group (Payne
Institute, Colorado School of Mines) turns this into **VIIRS Boat Detection** (VBD): a list of every boat light it finds, with
time and position. The reprocessed ("final") nightly files from July 2016 on are free with an account, licence CC BY 4.0.

**Data.** 1,035 nights of VBD v23 global files (`src/fetch-vbd.js`; every file and its SHA-256 in `sources/vbd-files.json`),
cut to 45–20°S, 75–112°E: July 2016 to January 2017, January to June 2018, March to April 2025, December to February of
2019–2026. Analysis: `src/vbd-ships.js`, numbers in `sources/vbd-results.json`.

**Test on 2018 (known answer).** Malaysia's 18 weekly updates say which site Seabed Constructor was surveying each week.
Lone lights near the 7th arc (within 80 km of the arc, no other light within 50 km that night) fell inside that week's
site 26 times out of 163; chance would give about 10 (2.6 times as often, z = 5.2). So the search ship is visible from
space, but most lights near the arc are other ships, mainly fishing boats.

**Background.** Over all 1,035 nights, a strong light came back to one spot in Ocean Infinity's 2025–27 zone on 5 or more
nights within 24 only in July 2016, March to May 2018, January 2025 and January 2026. It never happened in the summers
2019–2024. Most of these spots show several lights on some nights (up to 6), as fishing fleets do; 34–36°S, 91.5–94.5°E
is visited by fishing boats.

**Result.** During the official search window (31 December 2025 to 23 January 2026), one strong light came back on
**14, 16, 17, 20 and 22 January** to the same block, **34.1–34.7°S, 94.1–94.9°E**, 40–80 km east of the 7th arc. It was
alone every night: the only such spot in the whole record with exactly one light each night. It is inside the zone
Ocean Infinity described and outside all earlier search coverage. That is what a single search ship working one area
looks like. **It is probably where Ocean Infinity searched in January 2026.** It is not proof: a lone fishing longliner
would look the same.

**For our suggestion** (35.4–36.0°S, 92.7–93.4°E): none of the 7 strong lights seen in the zone during the two search
windows is inside it. This does not show the area was left unsearched: moonlight (full moon on 3 January 2026) and cloud
hide many nights, and the March 2025 window had only 4 days.

**What would settle it:** Ocean Infinity or Malaysia publishing the searched area, or ship-tracking (AIS) records of the
Armada 86 05 for those dates. AIS archives far from shore are commercial, not free.

### Confirmed by AIS (added 30 November 2026)

Global Fishing Watch AIS data, published later in the day, show ARMADA 86 05 working (slow movement, 46 events, 316 hours)
at **34.03–35.49°S, 93.61–94.97°E from 1 to 23 January 2026**. The satellite night lights had placed the lone ship at
34.1–34.7°S, 94.1–94.9°E: the same block, found independently. The AIS also shows ARMADA 78 06 working at 35.2–36.5°S,
92.1–93.7°E from 11 to 28 March 2025 (layer `oi-2025-ship`), mostly on nights that are not in our light data.

## 2. MH370's contrail on 7 March 2014: no result

Two free night-time infrared passes covered the area where MH370 flew after its last radar contact (18:22 UTC), while it
was turning south: VIIRS at 18:54–18:57 UTC and MODIS (Aqua) at 19:05–19:15 UTC. We looked for its contrail with the
standard split-window test (10.8 µm minus 12.0 µm brightness temperature; `src/contrail-2014.js`).

- **No contrail is visible**, not from MH370 and **not from any other aircraft** on the busy airways over the Andaman Sea and the
  northern Strait of Malacca. Natural thin cirrus streaks lie over the area, along the same NW–SE direction as the airways.
- Because no flight left a visible contrail, the missing MH370 contrail tells us nothing. That night's conditions did not
  give contrails these satellites can see.
- The next VIIRS pass (20:24–20:42 UTC) ends near 88°E, west of the southbound track, so it cannot help.

Earlier attempts used Meteosat-7 (5 km pixels) and MODIS quick-look images (The Aviationist, March 2014; Science 2.0, 2014);
a 2018 preprint (arXiv:1811.09315) claims contrails near Christmas Island. This test used the full-resolution VIIRS night
infrared around the final major turn and checked against other aircraft. Its answer is that the method cannot help for MH370.

Data: NASA LAADS DAAC, VNP02MOD/VNP03MOD collection 2 (granules A2014066.1848, .1854, .2024 to .2042) and MYD021KM/MYD03
collection 7 (A2014066.1905, .1910). Free with a NASA Earthdata account.

**Rigorous re-run (3 December 2026):** [lilani-dk/mh370-contrail-test](https://github.com/lilani-dk/mh370-contrail-test).
The question was whether a faint contrail could hide below what the eye sees. A matched filter follows each reconstructed
route (LNAV, CTT, CMT), drifted by every wind from −30 to +30 m/s, at three heights with parallax, through the VIIRS 18:54
and MODIS 19:05 and 19:10 passes. It is compared with 300 random copies of the route in the same image.
- **No contrail** in any pass (p 0.20 to 0.93; a contrail would give p near 0). The test finds synthetic contrails of
  0.1-0.5 K, while real young contrails are 1-4 K. On 14 control nights it gave no false alarms.
- **Lights:** in the moonless Day/Night Band at 18:54, the spots where the aircraft was look like ordinary sea (45th and
  67th percentile). An airliner's steady lights are near the noise, so this neither shows nor rules it out.
- Code, results, images and SHA-256 of every NASA file are in that repository.
