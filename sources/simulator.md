# The captain's home flight simulator: recovered points (layers/simulator.geojson)

Built by `node src/simulator.js` on 2026-12-02 (owner request). Facts only, with sources; the wording stays neutral.

## What was recovered

- The Royal Malaysia Police seized the captain's home flight simulator on 15 March 2014. Their forensic report (19 May 2014)
  "documented more than 2,700 coordinates retrieved from separate file fragments and most of them are default game
  coordinates", and seven "manually programmed" waypoints "that when connected together, will create a flight path from
  KLIA to an area south of the Indian Ocean through the Andaman Sea". They were stored in a Volume Shadow Information file
  dated 3 February 2014, so the police "could not determine if the waypoints came from one or more files". The report
  "concluded that there were no unusual activities other than game-related flight simulations." (Safety Investigation
  Report MH370/01/2018, section 1.5.3(2), p.27, PDF p.73; checked against our copy of the report.)
- ATSB, *The Operational Search for MH370* (3 Oct 2017), pp.98-100: a partial reconstruction of a session from
  2 February 2014, a Boeing 777-200LR, "four complete and two partial data captures"; the first points "consistent with
  the route from Kuala Lumpur to Jeddah", which the captain was rostered to fly on 4 February; the simulated flight
  (about 4,200 NM) was longer than MH370's fuel allowed and "not consistent with the aircraft tracks modelled using the
  MH370 satellite communications metadata"; "enough similarities to the flight path of MH370 for the ATSB to carefully
  consider the possible implications for the underwater search area".
  https://www.atsb.gov.au/sites/default/files/media/5773565/operational-search-for-mh370_final_3oct2017.pdf (CC BY 3.0 AU)

## The six points

Values exactly as published by Iannello & Guillaume, "Further Analysis of Simulator Data Related to MH370" (29 Nov 2016),
Tables 1-3, from the police forensic data (https://www.dropbox.com/s/lvcz1fsxvphxob4/2016-11-29%20Further%20Analysis%20of%20Simulator%20Data.pdf?dl=0);
the same decimal positions are in the Independent Group's preliminary assessment of 14 Aug 2016. Order as the researchers
give it; police coordinate numbers in brackets.

| Point | Position as published | Alt (ft) | Heading | Ground speed (kt) | Fuel (kg) |
|---|---|---|---|---|---|
| 2N (6) | N2°44'52.6561" E101°43'20.3843" (KLIA runway 32R) | 70 | 326.2 | 0.0 | 68,424 (derived) |
| 3N (1) | N3°24'54.5139" E100°53'8.0655" | 23,247 | 305.3 | 403.1 | 65,129 |
| 5N (2) | N5°6'41.8671" E98°35'16.6071" | 32,246 | 314.8 | 433.6 | 64,440 |
| 10N (3) | N10°10'59.2526" E90°13'28.2634" | 40,003 | 255.5 | 469.5 | 62,700 |
| 45S1 (4) | S45°5'6.8357" E104°8'43.9576" | 37,651 | 178.2 | 363.8 | 0 |
| 45S2 (5) | S45°7'39.5993" E104°8'26.9998" | 4,000 (typed in) | 193.0 | 195.1 | 0 |

## How it is drawn, and what is not

- The six points as dots. A thin dotted line joins them in the researchers' order and is labelled **not a flown route**:
  all sources agree the simulated aircraft was moved by hand between points, and fuel was changed between some of them.
- Between 10N and 45S1 nothing was recovered (about 3,300 NM). That stretch is drawn fainter, as the shortest way
  (great circle) between the two, and labelled as a gap.
- Not drawn: the 2,700 default game coordinates; two files for an aircraft parked at KLIA (no positions published); the
  researchers' recreated waypoint route and their extension of the line towards McMurdo Station; the police image
  (Figure 1.5A of the SIR), which is linked through the report, not hosted.

## Views (attributed)

- Iannello & Guillaume (2016) and the Independent Group: shared markers in the data; "almost certain that the recovered
  data sets were from a single flight session" (Iannello, 12 Oct 2017,
  https://mh370.radiantphysics.com/2017/10/12/simulator-data-from-computer-of-mh370-captain-part-1/). The IG: "We have no
  comment on whether this evidence links Captain Zaharie Shah to a crime."
- Jeff Wise (31 Aug 2016, https://www.jeffwise.net/2016/08/31/mh370-flight-simulator-claim-unravels-under-inspection/):
  the points could come from two or three separate flights.
- Malaysia's transport minister Liow Tiong Lai (4 Aug 2016, The Star,
  https://www.thestar.com.my/news/nation/2016/08/04/mh370-no-proof-flight-deliberately-crashed): "one of thousands of
  simulations to many parts of the world"; "We cannot, just based on this, confirm he did it."
- The Joint Agency Coordination Centre (July 2016): the information "shows only the possibility of planning. It does not
  reveal what happened on the night of the aircraft's disappearance, nor where the aircraft is located."
- Software: reported as Microsoft Flight Simulator X; the aircraft model in the data (PSS 777-200LR) exists only for
  Flight Simulator 2004 (Iannello & Guillaume 2016).

The police report itself is a leaked confidential document (New York Magazine, 22 July 2016; Le Monde, 12 Aug 2016); it is
not hosted or quoted here beyond what the sources above publish.
