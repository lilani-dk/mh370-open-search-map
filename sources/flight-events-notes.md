# MH370 flight path and tracking events: research notes (2026-11-30)

Output: `flight-events.json` in this folder (compiled 30 November 2026 from the sources below; the local file paths mentioned are the compiler's working copies).
Schema as requested, plus some extra keys: `meta`, `path_segments`, `handshakes[].arc` / `use_for_arc`, `waypoints[].method` / `confidence`.

## Sources used
- SIR: Safety Investigation Report MH370/01/2018, 2 July 2018. Downloaded from SKYbrary (skybrary.aero/sites/default/files/bookshelf/3014.pdf, 495 pages) to `src/sir.pdf` and `src/sir.txt`. Page references use the printed page first and the PDF page in brackets. In the main body, PDF page = printed page + 46.
- JON (Ashton et al. 2015): Table 1 on p.3 (raw BTO/BFO) and Table 6 on p.16 (refined values: corrected log-on BTOs and the BFOs of the two calls). Section 3.3 is on p.7, the BTO bias (Table 3) on p.6, and the MEKAR/IGOGU text on p.18-19.
- ATSB Operational Search (3 Oct 2017): history of the flight on p.9-11, Table 3 (key events) and Table 4 (SATCOM events).
- ATSB Jun 2014 (local copy updated 30 July 2015): p.2-3 and p.18 (handshake list), p.38 (VAMPI, MEKAR, NILAM, IGOGU). ATSB Oct 2014: p.2. ATSB Dec 2015: p.9-10 (log-on sequences).
- DSTG book (2016): p.7-9 and p.19-21 (radar data 16:42:27-18:01:49 at 10 s, plus the 18:22:12 point).
- AIP Malaysia ENR 3.3 RNAV routes (aip.caam.gov.my static "aip pdf" set): saved to `src/aip_enr33.pdf`. N571 is on ENR 3.3-7 (AMDT 2/2011), M765 on ENR 3.3-5 (AMDT 1/2010). Distances computed from these coordinates match the AIP's published leg lengths (154 / 68 / 34 / 104 NM). These pages predate 2014, but I have not proven that no amendment came between 2012 and 2014.
- UGIB (Ulich et al. 2020) is NOT official. It is used only where flagged, for the Butterworth positions near Penang.
- Factual Information (8 Mar 2015) was NOT retrieved: mh370.mot.gov.my no longer resolves and the MOT links return 404. The SIR repeats and extends it, so all citations point to the SIR.

## Solid (official, numeric)
- Six ACARS positions 16:41:43-17:06:43 (SIR Table 1.9A, p.113). The SIR prints "01.988" for the 16:51:43 longitude; I read it as 101.988.
  - Three more one-digit misprints are corrected (2026-12-03): 16:41:43 latitude 2.667 → 2.767 (2.667 is 9 km south of
    runway 32R at 103 ft; 2.767 lies over the runway), 17:01:43 longitude 102.434 → 102.534 and 17:06:43 102.713 → 102.813
    (the printed points lie 10.2 and 10.4 km off the straight track through the 16:46:43 and 16:56:43 samples, the
    corrected ones 0.2 and 0.4 km). The printed values are kept in `printed` on each entry. The raw ACARS downlinks in the
    full Inmarsat log read the corrected values; see https://github.com/lilani-dk/mh370-inmarsat-recheck (item 7).
- Waypoint coordinates from the AIP: IGARI (also in SIR p.235 fn 14), VAMPI, MEKAR, NILAM, IGOGU, GUNIP, KADAX, ABTOK, GOLUD, VENLI, GIVAL.
- All event times listed in SIR Table 1.9C (p.124-130), SIR 1.1 (p.1-20) and ATSB Tables 3 and 4.
- BTO/BFO from JON Tables 1 and 6. For arcs 1-7 use the rows with use_for_arc=true: 12520 (corrected), 11500, 11740, 12780, 14540, 18040, 18400 (corrected).

## Derived or approximate (flagged in the JSON)
- **Last radar point 18:22:12.** No coordinate is published. I placed it 10 NM past MEKAR along N571, at 6.5777 N, 96.3408 E. The SIR also says "about 195 nm from Butterworth", but that point is about 251 NM from RMAF Butterworth. The two statements are inconsistent, and the conflict is recorded in the event.
  - **Update 2027-01-01:** in December 2026 Malaysia released civil and military radar material to the independent analyst V. Iannello. He published a composite image with Malaysia's permission, but not the data tables ([post, 15 Dec 2026](https://mh370.radiantphysics.com/2026/12/15/mh370-new-evidence-validates-the-lido-hotel-radar-image/)). His Table 1 gives the 18:22:12 position as measured on a military radar screenshot, 6.572 N 96.324 E, and shifted onto N571, 6.583 N 96.329 E. The shifted point is his recommendation and lies about 1.1 NM from mine. The map shows it as a separate dashed marker (kind `radar-fix-2026`, event E32A), labelled as an analyst estimate. The official-description marker and the traced track are unchanged. Only his published coordinates are used; his figures are not digitised, because he was not allowed to share the tables.
- **MEKAR passage time 18:21:02.** Back-computed from 10 NM at 516 kt.
- **Points around IGARI.** 17:19:26 and 17:19:30 are placed 8.6 NM before IGARI, and the last SSR symbol at 17:21:13 is placed 3.2 NM after IGARI. The distances are from SIR Fig 1.1A; the directions are my assumption.
- **BITOD.** Not found in an authoritative source. It is placed 37 NM from IGARI (SIR p.284) on the M765 bearing and needs the Vietnam AIP value.
- **PUKAR.** No coordinates.
- **The turn-back and peninsula crossing (17:21-18:01).** Radar-tracked, but the positions are not published, only text and figures (SIR Fig 1.1B/1.1C/1.1F, OPS Fig 3, JUN2014 Fig 2, DSTG Fig 4.1). Points used:
  - ABTOK/KADAX/GOLUD mean: AIP coordinates, no time.
  - South of Penang at 17:52:27: UGIB reading, not official. The official text says only "10 nm south of Penang Island".
  - Pulau Perak at 18:01:59: the island's coordinate.
  - VAMPI: no time.
  - **Update 2026-12-01:** the map no longer draws these points as straight lines. It draws the radar track traced from DSTG Fig. 4.1, IGARI to 18:22, with estimated times. See `radar-traced.md`: about 2-3 km accuracy, traced from a published figure, not the radar data. The UGIB Penang readings lie 0.2-0.3 km from it, Pulau Perak 2.1 km, and E32 1.2 km from its end.

## Conflicts between sources
- **Departure:** SIR and ATSB give 1642. 16:41:43 is the time of the first ACARS sample, which UGIB calls take-off.
- **Vietnamese SSR loss:** ATSB gives 17:20:33, the SIR 17:20:59 (one SIR line prints "[0120:45 MYT]").
- **Second unanswered call:** SIR, ATSB and JON give 23:13:58 (JON 23:14:03); DSTG gives 23:15:58.
- **ACARS report time:** SIR, ATSB and DSTG give 17:07:29; GES receipt was 17:07:48 (SIR Table 1.9C); UGIB says 17:07:49; JON's R-channel burst is 17:07:19.
- **18:01:59 military blip:** the SIR prints "heading 022, 4,800 ft". These are given as printed, and the SIR itself calls the altitude/speed values unreliable.

## Not found in the given sources
- Thai military radar and Indonesian radar: there is nothing numeric. The SIR (p.18) says Medan did not detect the aircraft, and that the Indonesian military "picked up MH370 earlier as it was heading towards IGARI".
- The Lido-slide military plot ("Last plot 02:22H") is shown only in UGIB Fig 7, p.9 (figure only).
