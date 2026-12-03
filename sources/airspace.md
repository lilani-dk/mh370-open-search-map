# Airspace borders near the flight (layers/airspace.geojson)

Built by `node src/airspace.js` on 2026-12-02 (owner request: the Thai "military radar zone" the route is said to skirt).

## What is drawn

- **Thailand Air Defense Identification Zone (TADIZ)**, as printed in AIP Thailand GEN 3.3 section 8.1 (AIRAC 30 Nov 2023,
  https://aip.caat.or.th/2023-11-30-AIRAC/html/eAIP/VT-GEN-3.3-en-GB.html). The coordinates are copied verbatim. Drawn: the
  Gulf of Thailand points, the Thailand-Malaysia border between them, and the Andaman Sea points. Not drawn: the parts
  "along the national border between the Kingdom of Thailand and Myanmar, Laos, Cambodia", far from the flight.
- **Kuala Lumpur FIR boundary**, from AIP Malaysia ENR 2.1 (19 May 2026,
  https://aip.caam.gov.my/aip/eAIP/2026-05-19/html/eAIP/WM-ENR-2.1-en-MS.html). The stretch along the Malaysia/Singapore
  border is not drawn.
- **Bangkok FIR boundary**, Gulf of Thailand part, from AIP Thailand ENR 2.1 (AIRAC 26 Nov 2026,
  https://aip.caat.or.th/2026-11-26-AIRAC/html/eAIP/VT-ENR-2.1-en-GB.html). Its Andaman part is the same line as the KL
  FIR's (the two AIPs differ by up to 10 arc-seconds), so it is drawn once.
- **Waypoints VAMPI, MEKAR, NILAM** on airway N571, from AIP Malaysia ENR 4.4.
- **Land border:** Natural Earth 1:10m admin-0 boundary lines (public domain), Thailand-Malaysia, chained west to east in
  `sources/airspace-th-my-border.json`. Between two printed points the line follows the border from its vertex nearest the
  first to its vertex nearest the second.

## The wider region (layers/airspace-region.geojson, added 3 December 2026)

Built by `node src/airspace-region.js` from `sources/airspace-region.json`, which keeps each AIP's printed text verbatim;
the script parses the coordinates from that text.

| Drawn | Source and edition |
|---|---|
| Ho Chi Minh FIR (VVTS) | AIP Vietnam ENR 2.1, 2015-03 amendment (archived copy); the 2025 edition prints the same points |
| Singapore FIR (WSJC), **as before 2024** | AIP Singapore ENR 2.1, AIRAC 12 Nov 2015 (CAAS archive); the boundary changed only with the 2024 Indonesia-Singapore realignment |
| Jakarta FIR (WIIF), Indian Ocean and Java Sea parts | ICAO Asia/Pacific Air Navigation Plan Vol I, Table ATM I-1 (Dec 2023); the Indonesian AIP could not be reached. The Riau/Natuna stretch, realigned in 2024, is left out |
| Yangon FIR (VYYF) | AIP Myanmar ENR 2.1, 17 Jun 2016 (the 2019 edition is identical) |
| Chennai FIR (VOMF) | eAIP India ENR 2.1, 25 May 2017 archive (printed to whole minutes) |
| Kolkata FIR (VECF) | eAIP India ENR 2.1, 23 Mar 2023; its sea part is the same as in 2017 |
| Colombo FIR (VCCF) | AIP Sri Lanka ENR 2.1 (page of 30 Jun 2022); the same points are in the ICAO plan |
| Melbourne FIR (YMMM), which holds the whole search area | CASA instrument OAR 061/14, 29 May 2014 (legislation.gov.au); its line to the South Pole is drawn down the 75°E meridian to 60°S |
| India: air defence zones East, South and Sub South-East (Andaman and Nicobar) | eAIP India ENR 5.2, 23 Mar 2023; no 2014 edition was found |
| Airways N571, P628, P627, L510, M765, R208, B466, P574, M300, N640, L894 | AIP Malaysia (2026), AIP Vietnam (2015), AIP Sri Lanka |

- **No March 2014 edition is online for most of these.** The nearest archived editions are used. Where a later edition exists,
  it prints the same boundary, except for the 2024 Singapore-Jakarta change handled above.
- Stretches the AIPs describe in words (along a coast, a border or an arc) are not drawn, so some lines have gaps.
- Lines are drawn straight on the map between printed points.
- Not found: an Indonesian air defence zone with coordinates, the Melbourne instrument in force in March 2014 (OAR 128/13),
  official coordinates for the waypoints ISBIX and BEDAX, and the airways' continuations inside the Chennai, Jakarta and
  Melbourne FIRs.

## Limits

- **2014 text not verified.** The online AIP archive starts in 2020. The TADIZ text above stood from at least 2020 until AIP
  AMDT 12/25 (27 Nov 2025); that it was the same in March 2014 is likely but not proven.
- **The zone was redrawn on 27 Nov 2025** (ENR 5.2 section 2, https://aip.caat.or.th/2026-11-26-AIRAC/html/eAIP/VT-ENR-5.2-en-GB.html)
  to follow Thailand's EEZ, reaching far further west into the Andaman Sea. That line did not exist in 2014 and is not drawn.
- The point printed "062524N100000E" has a 6-digit longitude; it is read as 100°00'00"E.
- **No radar coverage is drawn.** No range or site details for the Thai military radar are published; a circle would be invented.
- The AIPs state no reuse licence. Coordinates are copied as facts from official publications, with the source.

## The "flew along the edge to avoid detection" idea

- Shortest distance from the radar track to the TADIZ line (pre-2025 text), computed by `src/airspace.js`: Pulau Perak
  (18:02 UTC) 39 NM, VAMPI 65 NM, MEKAR 100 NM, last radar point (18:22 UTC) 106 NM. Over the peninsula, near Kota Bharu,
  the track did run close to the Thai border.
- No official or peer-reviewed source says the route was chosen to avoid Thai airspace or radar. The idea comes from
  independent writers, mainly Jeff Wise, "How MH370 Got Away" (19 Sep 2016, https://www.jeffwise.net/2016/09/19/how-mh370-got-away/),
  who presents it as his inference. The 2018 Safety Investigation Report does not mention the ADIZ.
- What Thailand said: Royal Thai Air Force spokesman, 18 March 2014: an unknown aircraft was detected at 00:28 Thai time
  (01:28 MYT, 17:28 UTC) heading south-west towards the Strait of Malacca, later seen turning north over the Andaman Sea; it
  was not reported because it was not in Thai airspace and not a threat; "It's not confirmed that the aircraft is MH370"
  (AFP via Dawn, 19 Mar 2014, https://www.dawn.com/news/1094176).
- SIR 2018, section 1.1.3: Bangkok ATC (AEROTHAI) saw transponder code A2157 from 17:11 UTC; "As the flight plan of MH370
  did not fall under the purview of Thailand's FIR, Bangkok ACC did not pay attention to this flight"; the symbol
  disappeared at 17:21:13 UTC.
