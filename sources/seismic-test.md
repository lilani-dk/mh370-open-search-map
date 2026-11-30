# Listening for the impact: open seismometers, 8 March 2014

*Frederik Lilani and Claude, 30 November 2026.*

**Idea:** a fast impact on the sea makes sound that travels far in the ocean's sound channel (a "T-phase") and can be picked up
by seismometers on islands and coasts. The underwater hydrophones best placed to hear it (CTBTO station HA01 off Cape Leeuwin)
are restricted: IRIS lists them, but serves no data. Four open seismic stations were running:

| Station | Where | Distance to the arc at 25–38°S | Window for an impact at 00:19–00:28 UTC |
|---|---|---|---|
| II.COCO | Cocos (Keeling) Islands | 1,510–2,960 km | 00:35–01:01 |
| AU.XMIS | Christmas Island | 1,670–3,460 km | 00:37–01:06 |
| II.DGAR | Diego Garcia | 3,660–3,800 km | 01:00–01:10 |
| AU.NWAO | Narrogin, Western Australia | 1,760–2,570 km | 00:38–00:56 |

Data: IRIS FDSN web services (free), vertical broadband (BHZ), 00:00–02:00 UTC. Sound speed in the channel: 1.485 km/s.
Scripts: `src/seismic-spectrograms.mjs` (pictures with the windows) and `src/seismic-band.mjs` (2–15 Hz power in 10-second
windows; flags those more than 4 times the median).

## Control: can the stations hear a known event?

On 7 March 2014 at 23:52:19 UTC, an M4.1 earthquake struck about 300 km from Christmas Island (USGS). At AU.XMIS it stands
**217 times above the background** at 23:53:30. The method detects real events of that size and distance clearly.

## Result

- **No identifiable impact signal.**
  - Inside the windows there are only weak blips, 4–8 times the background: Cocos at 00:52:40, Christmas Island at 00:56:20.
  - The gap between them would fit an impact near 30°S at about 00:30, but this is not evidence. Each station shows 5–15 such
    blips in the two hours, and the gaps an arc impact could produce span a continuous 3–6 minutes, so a chance match is
    expected.
  - Diego Garcia shows nothing in its window. Narrogin is full of local noise.
- **Two strong signals fall outside the windows.**
  - Christmas Island at 01:16:10–01:17:40, up to 749 times the background. It is not the M4.1 Halmahera earthquake of 01:13:09
    (USGS), whose first wave should arrive at 01:18:40. For an impact sound to arrive then, it would have travelled from south
    of about 44°S, beyond the part of the arc the satellite data allows. Most likely a local or regional source too small for the
    USGS catalogue.
  - Cocos at 01:29:40, 51 times the background, also outside the windows.
- **Why a null result is expected:**
  - A 777 hitting the sea at about 200 m/s releases roughly 3 × 10⁹ J of kinetic energy, about a magnitude 2.5–3 earthquake,
    and only part of it becomes sound in the water.
  - At 1,500–3,800 km, and after crossing rock and coral to reach these sensors, that is probably below what they can detect.
  - The hydrophones that could hear it are the restricted ones.

![Cocos](../images/seismic/spec-COCO.webp)
![Christmas Island](../images/seismic/spec-XMIS.webp)
![Diego Garcia](../images/seismic/spec-DGAR.webp)
![Narrogin](../images/seismic/spec-NWAO.webp)

**Download:** `https://service.iris.edu/fdsnws/dataselect/1/query?net=II&sta=COCO&loc=10&cha=BHZ&starttime=2014-03-08T00:00:00&endtime=2014-03-08T02:00:00`
and the same for II.DGAR (loc 00), AU.XMIS and AU.NWAO (loc --); save as `data/seis/<STA>.mseed`. Earthquakes: USGS FDSN event
service.
