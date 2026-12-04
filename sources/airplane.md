# Airplane page data (airplane.json)

Facts about 9M-MRO, its cabin, the people aboard (counts only) and its cargo, compiled 2026-12-04. Every block in `airplane.json` lists its sources with report page numbers. `source_index` holds the full titles and links.

## Sources used

- **Factual Information (FI)**, Malaysian ICAO Annex 13 Safety Investigation Team, MOT Malaysia, 8 Mar 2015 (MH370/01/15):
  https://www.mot.gov.my/en/Laporan%20MH%20370/Factual%20Information%20Safety%20Investigation%20For%20MH370.pdf
  Used for the airframe, engines and APU (p.22), maintenance (pp.23-26), weight and fuel (pp.29-30), the flight and cabin crew profiles (pp.13-20), in-flight services (p.84), cargo (pp.102-108), and the cabin description in appendix 1.6E.
- **Safety Investigation Report (SIR)**, 2 Jul 2018 (MH370/01/2018):
  http://mh370.mot.gov.my/MH370SafetyInvestigationReport.pdf ([archive](https://web.archive.org/web/2018id_/http://mh370.mot.gov.my/MH370SafetyInvestigationReport.pdf))
  This report repeats the FI data and adds the nationality table, children and infants, passengers per class, and the police seating diagrams (pp.263-272), plus the 10-vs-11 cabin crew note (p.421).
- **Boeing D6-58329 Rev E** (777-200/200ER/300 airport planning), for the type's dimensions, weight limits, fuel capacity and hold capacity:
  https://www.boeing.com/content/dam/boeing/v2/airports/acaps/777-200-200ER-300_Rev_E.pdf
- **Malaysia Airlines releases of 8 March 2014**, as reported by The Star, NBC, FlightGlobal and Malaysiakini. These give the crew names and the first nationality counts.
- **Secondary sources**: Airfleets for the first flight date, and Seatlink and SeatMaestro for seat pitch. These are marked as secondary in the JSON.

## Choices made

- **No passenger names or per-passenger details.** The SIR seating diagrams were only used to read the cabin layout (row numbers and seat letters).
- **Crew names.** The official reports describe the 10 cabin crew by role, age and experience but never name them. Names are only attached where a published source ties a name to a role: Patrick Francis Gomes as In-flight Supervisor (The Star) and Andrew Nari as Chief Steward (MAS list via Malaysiakini). The other 8 names from the MAS list are kept in `crew_other_names`, without roles.
- **Layout.** Business is 2-3-2 (rows 1-5) and economy is 2-5-2 (rows 11-27 and 29-41). Rows 6-10, 13 and 28 do not exist. This was read from the SIR police diagrams (Figs 1.18O-1.18W) and fits 35 business seats (5 x 7). The 2-5-2 economy layout is also what Seatlink describes.

## Where sources disagree

- **Seats**: 35 + 247 = 282 (FI/SIR text) vs 35 + 249 = 284 (SIR seating diagram and SIR 1.18.3).
- **Pilot hours**: the FI/SIR give 18,423:40 h (Captain) and 2,813:42 h (FO). MAS on 8 Mar 2014 gave 18,365 h and 2,763 h.
- **Chief Steward's age**: 49 (FI) vs 50 (MAS list via Malaysiakini).
- **Nationalities**: MAS's first count had US 4 and France 3, later corrected to 3 and 4. "Italy" and "Austria" were two Iranians on stolen passports. Press lists differ on whether China is 152 + 1 infant or 153. The SIR table, which adds up to 227, is used.
- **Fuel**: 49,700 kg on board after refuelling (flight-deck indication) vs 49,100 kg take-off fuel (flight plan).
- **Dry operating weight**: 145,150 kg (2009 weight schedule) vs 143,283 kg (the loadsheet figure the weight table adds up with).
- **Weight table**: the "Maximum" column is printed out of line with the rows in both reports. 286,897 kg MTOW is certain. Reading the other two values as 195,044 kg ZFW and 208,652 kg landing weight is our interpretation, and Boeing's Rolls-Royce figure for max landing weight is 206,384 kg.
- **Mangosteen positions**: the text has AKE3497MH at 41L and AKE90787MH at "41F"; the SIR figure table has them swapped. **Motorola air waybill**: 232-10677085 (FI) vs 232-0677085 (SIR).
- **Weights that don't add up**: 17,015 kg passengers + 3,324 kg baggage vs 16,790 kg "Passenger & Luggage" on the loadsheet. Neither report explains this.

## Gaps

- **Seat pitch**: not in any official source. The secondary sites disagree (business 62 in vs "75"; economy "34") and are undated, so the field is null.
- **Galleys and lavatories**: no count is given. Only their positions appear in the police diagram.
- **Meal service timing**: not documented anywhere official.
- **Cargo pieces**: per-consignment piece counts (apart from the 4 mangosteen ULDs) and most hold positions are only in the scanned cargo manifest (Appendix 1.18H), which was not transcribed.
- **First flight**: 14 May 2002 comes only from Airfleets. The page blocked automated reading, so it was seen through a search summary.
- **Manifest and archives**: the official manifest PDF linked in the FI now returns 404. SeatGuru redirects to Tripadvisor, and the Wayback Machine was offline on 2026-12-04, so no archived 2014 seat map was checked.
