# The April 2014 "pings" and the seabed search (layers/pings-2014.geojson)

Built by `node src/pings-2014.js` on 2026-12-02 (owner request).

**What:** acoustic signals detected in April 2014 that were thought for a time to come from MH370's flight recorder
underwater locator beacons, and the Bluefin-21 seabed search that followed. On 29 May 2014 the ATSB advised that "the area
can now be discounted as the final resting place of MH370" (JACC media release, 29 May 2014,
http://web.archive.org/web/2014/http://www.jacc.gov.au/media/releases/2014/may/mr048.aspx).

**Positions and precision:**
- Haixun 01, 4 April: 25.975°S 101.461°E, the only position published as text (ATSB, *The Operational Search for MH370*,
  3 Oct 2017, p.38). Heard with a hand-held hydrophone from a rescue boat, so approximate in practice. Our own 2014 AIS
  layer shows Haixun 01 loitering near 26.06°S 101.35°E on 4-7 April, consistent with it. The weaker 5 April detection
  "3 km west" (ATSB 2017) / "within just two kilometres" (JACC) has no published position and is not drawn.
- Ocean Shield detections 1-4 (US Navy TPL-25): no coordinates were published as text. Positions are digitised from ATSB
  2017 Figure 23 and Figure 25 using their latitude/longitude grid ticks (the two figures agree to about 30-150 m); treat
  them as about ±0.5 km. Times are exact, from the JACC press conference of 9 April 2014
  (http://web.archive.org/web/2014/http://www.jacc.gov.au/media/interviews/2014/april/tr008.aspx). The distance labels
  printed in Figure 23 do not all match its grid (e.g. "8 km" between 1 and 2 against about 10 km on the grid).
- "Detection 5" (10 April): a broadband signal "suspected of originating from a malfunction within the TPL" (ATSB 2017
  p.39, footnote 22), digitised the same way; the 2014 ATSB report labels a point there as a sonobuoy detection instead.
- Bluefin-21: no outline of its coverage is published as data. Drawn are the official tasking circles (10 km around
  detection 2, 3 km around detections 1, 3 and 4; ATSB 2017 p.41), labelled "tasking, not coverage". The actual coverage
  (about 860 km²) is in ATSB 2017 Figure 25, which is linked, not copied (it is ATSB using Phoenix International data).

**Outcome and later explanation:** the AUV found no aircraft debris. Phoenix International later found that a faulty
self-test cable made the locator's own test beacon emit about 33 kHz with similar characteristics (ATSB 2017 p.40). A US
Navy official (Michael Dean, CNN, 28 May 2014) said the pings were likely from another man-made source; the Navy called
that comment "speculative and premature" (AP/CBS, 28 May 2014).

**Rights:** facts and positions from ATSB reports (CC BY 3.0 AU, "Source: Australian Transport Safety Bureau") and JACC
statements; the ATSB, AMSA and Phoenix International charts are linked, not reproduced.
