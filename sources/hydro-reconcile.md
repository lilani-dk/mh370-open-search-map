# Underwater sound, part 3: every published candidate on one footing, and what HA01 could hear

*Built 3 December 2026 by `node src/hydro-reconcile.js` -> `sources/hydro-reconcile.json` and `node src/hydro-visibility.js` ->
`sources/hydro-visibility.json`. Published times and bearings only; no restricted waveforms. Follows `hydro.md` (the Perth Canyon
loggers) and `hydrophones.md` (the stations). A model study, not a finding; nothing on the map changes.*

## 1. The reconciliation catalogue

Since 2014, five analyses have put forward 24 candidate arrivals at HA01 (Cape Leeuwin) with a time and a bearing:

- Stead (Los Alamos 2014);
- Fenimore, Kunkle and Stead (Los Alamos 2014);
- Kadri et al. 2017;
- Kadri 2024, whose Table 1 lists 19;
- Curtin (2014).

Nobody had put them side by side. For each one, I took four steps:

1. Find where its bearing from HA01 meets the 7th arc (sea level).
2. Work out how long sound takes from that point to HA01 in the sound channel. I used 1.475-1.495 km/s, as `hydro.md` does.
3. Infer when the sound must have been made.
4. Compare that time with the end of the flight.

The end-of-flight window has three limits:

- At the last transmission (00:19:37) the aircraft was still airborne and descending at 13,800-25,300 ft/min. No impact can come before about 00:20:07.
- A steep descent ends within about four minutes, within 15 NM of the arc.
- A glide can carry the aircraft at most about 140 NM further, at a mean speed of 150-420 kt.

| Candidate | Arrival at HA01 | Bearing | Where it meets the arc | Sound made (if on the arc) | Verdict |
|---|---|---|---|---|---|
| Stead (LANL) 2014 | ~00:51:58 | 246.9° | 40.95°S 81.63°E | 00:19:03-00:19:30 | **Too early.** It would need sound at 1.52-1.71 km/s; the SOFAR channel carries 1.48-1.50 |
| Kadri 2017 E2 | 00:50:00 | 234.6° | never meets the arc | (Kadri: 43.5°S 94.5°E) | **No.** Its bearing passes south of the arc's end |
| Kadri 2017 E1 / Curtin | 01:34:40 / 01:34:50 | 301.4-301.6° | 26.7°S 100.7°E | 01:17 | **No.** 57 minutes after the last transmission; Curtin locates it far north-west, probably geological |
| Kadri 2024: 5 of the 19 | 00:38:29-00:47:04 | 254-343° | 11.7-38.1°S | before 00:19:30 | **Too early** |
| Kadri 2024: 1 of the 19 | 00:49:41 | 234.67° | never meets the arc | | **No** (same bearing as Kadri 2017 E2) |
| Kadri 2024: 2 of the 19 (303.3°, 310.0°) | 00:40:34, 00:41:43 | | 26.4°S, 24.9°S | 00:22:45-00:23:40 | Fits an impact near the arc |
| Kadri 2024: 10 more of the 19 | 00:45:36-00:55:07 | 258-330° | 19.3-36.7°S | 00:26:52-00:36:45 | Fits only a glide, 46-140 NM from the arc |
| **Kadri 2024 "signal of interest"** | 00:54:30 (text: 00:52) | 306.18° | 25.76°S 101.35°E | 00:36:31-00:36:45 | Fits only a glide of 104-140 NM, at the edge of what is possible |
| Anderson 2026 (HA08) | 01:59:20 | 93.7° from HA08S | 8.36°S 107.92°E | 01:15:14-01:15:50 | Matches his claimed 01:15:18 event. **No as an impact:** that is 56 minutes after the last transmission |

**The chance check decides how much any "fit" is worth.** I drew 3,000 random arrivals: times spread evenly over Kadri's Table 1
window (00:36-00:56) and bearings spread evenly over the directions that meet the arc. **71 % pass the same test**: 21 % fit an
impact near the arc and 50 % fit a glide. Of Kadri's 19 arrivals, 2 fit an impact near the arc (11 %) and 11 fit only a glide (58 %): 68 % in all.
That is what chance gives. **The published catalogues contain no arrival that stands out from background events by its time and
bearing.** Kadri's 306° signal is not special by this test, and Stead's southern event, the strongest in the Los Alamos
back-projection, arrives too early for an impact after 00:19:37 at any realistic sound speed.

Los Alamos assumed an impact at 00:20:15. Their back-projection works only with an effective sound speed of about 1.5 km/s. With
the usual 1.48 km/s, the source of their strongest event moves either off the arc or to before the end of the flight. They also
found that the event back-projects more strongly to two places well off the arc (LA-UR-14-28179, Fig. 6).

## 2. What HA01 could hear: a ray model along the whole arc

`hydro.md` used a simple coupling rule for Perth Canyon and left a proper propagation model as an open task. This is that model,
for HA01, which sits in the sound channel at about 1,050 m:

- **Path and bathymetry:** every 0.5° of the arc from 8°S to 41.5°S, along the great circle to HA01, with ETOPO 2022 15″
  bathymetry every 2 km.
- **Sound speed:** from the World Ocean Atlas 2023 January-March climatology (Mackenzie equation).
- **Source:** a near-surface source with the dipole directivity of a surface impact.
- **Rays:** 1,700 rays per source and three source points per arc position. Rays reflect at the sea surface and lose
  energy at each seabed bounce.
- **Measure:** the energy in the channel (600-1,500 m) 40 km before HA01's own slope, relative to the best-heard point on
  the arc.

| Arc segment | Relative level | Main path | Why |
|---|---|---|---|
| 8-11°S (Java end) | **no energy arrives** | none | Every path runs along the shallow north-west Australian margin (775-1,400 m) |
| 11.5-22°S | -13 to -57 dB | 3-13 seabed bounces | No depth excess near the source and long paths |
| **22.5-26°S** | **0 to -6 dB** | 1-2 bounces | Deep water all the way, short range (1,600-1,740 km) |
| 26.5-33.5°S | -12 to -69 dB | 3-15 bounces | Broken Ridge and the Diamantina zone block or scatter the paths |
| **34-38°S** | **0 to -8 dB** | **no seabed contact** | Cooler surface water gives a depth excess: sound turns before the bottom and reaches the channel |
| 38.5-41.5°S | -6 to -15 dB | 0-3 bounces | Longer range (2,400-3,050 km); some paths without seabed contact |

**What follows:**

- **Silence at HA01 means most at 34-38°S and 22.5-26°S.** Those are the parts of the arc with the best paths to the station. This
  is the opposite of the simple Perth Canyon rule. That rule judged only how a sound couples down a nearby slope; the ray model
  also counts sound that refracts in deep water without touching the seabed, which is how energy from 34-38°S reaches HA01. Kadri's
  argument that an impact should have been heard therefore applies most strongly to the core of the official search area.
- **Silence means least north of 22°S and at 27-33.5°S.** At the Java end, HA01 could hear nothing at all. An absence of an
  arrival at HA01 says nothing about Anderson's site.
- **The size of the effect is unknown.** The model gives relative levels only: it cannot say whether an impact at 34-38°S would
  have been above HA01's noise. That needs the source level of a 777 hitting the sea and HA01's noise floor that morning. No
  published number exists for the first; the second is in the restricted waveforms. Until then, silence is at most weak evidence,
  and the combined model keeps the sound factor off (`global-sensitivity.md`: it does not move any answer).

## Limits

- Ray theory holds above roughly 10 Hz. A parabolic-equation code (RAM) would be needed for the 2-10 Hz band where impact energy
  peaks.
- The seabed loss is a generic curve, and the receiver's last 40 km (its own slope) is not modelled.
- Adjacent points can differ by 10-20 dB where few rays reach. The table gives ranges for that reason, and individual points with a
  source-position spread above 20 dB (`spread_db` in the JSON) should not be read alone.
- The Kadri 2017 and 2024 numbers come from the papers' full text (Europe PMC). Stead's arrival time is read from his Figs. 1-4
  (energy between 57.8 and 60 s after 00:51).
- I treat Kadri's Table 1 bearings as true bearings and use them as published.

## Sources

- Stead, *Analysis of hydroacoustic and seismic data...*, Los Alamos LA-UR-14-24972 (2014)
  ([OSTI 1136454](https://www.osti.gov/servlets/purl/1136454)).
- Fenimore, Kunkle, Stead, Los Alamos LA-UR-14-28179 ([OSTI 1160107](https://www.osti.gov/servlets/purl/1160107)).
- Kadri et al., Sci. Rep. 7:13949 (2017) ([PMC5654828](https://pmc.ncbi.nlm.nih.gov/articles/PMC5654828/)).
- Kadri, Sci. Rep. 14:10102 (2024) ([PMC11065988](https://pmc.ncbi.nlm.nih.gov/articles/PMC11065988/)).
- Curtin report 2014-30 (ATSB 2017, Appendix H).
- Iannello, 10 March 2026 (Anderson).
- World Ocean Atlas 2023 (NOAA NCEI).
- ETOPO 2022 (NOAA NCEI).
