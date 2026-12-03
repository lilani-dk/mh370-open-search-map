# Eyewitnesses, tested against the radar and satellite data

*Frederik Lilani and Claude, 3 December 2026. Data: `sources/witness-sightings.json` (every claim with its sources).
Test: `node src/witness.js` → `sources/witness-test.json`, layer `witness-sightings`.*

Ten sightings were reported for the night of 7-8 March 2014. None was on this map before. Each is tested against two
things the aircraft could not escape:

1. **The radar track, to 18:22 UTC.** Where the aircraft was at the witness's time, along the traced military radar path,
   timed at IGARI (17:20), the Penang phone contact (17:52), Pulau Perak (18:02) and the last radar point (18:22).
2. **The satellite arcs, after the radar.** At each handshake the aircraft's distance from the satellite is known. Between
   handshakes it can change by at most the distance flown. I allow 1,000 km/h over the ground, which is generous. A
   witness whose own distance from the satellite is further off than that cannot have seen it. After 00:19:29 UTC the
   engines had run out of fuel, so later sightings fail.

A witness passes if the aircraft could have been within 60 km at some moment in the reported window, or within 25 km
for a sound heard but not seen. Each window adds about 15-60 minutes either side of the reported time. "Possible" is
a necessary condition only. It does not show the witness saw MH370.

| Witness | Where, when (UTC) | Result |
|---|---|---|
| Kate Tee, yacht Aaza Dana | Andaman Sea, 6.63°N 94.44°E (boat GPS log); 19:00-19:35 | **Possible.** The arcs allow it near her boat at about 19:06 |
| Azid Ibrahim | Kuala Besar, Kelantan; 17:15-17:45 | **Possible.** The radar track passes 6 km away at 17:37 |
| Alif Fathi | Ketereh, Kelantan; 17:30-18:00 | **Possible.** The radar track passes 29 km away at 17:37 |
| Kudahuvadhoo villagers | Dhaalu Atoll, Maldives; 01:15-03:00 | **Ruled out.** About an hour or more after the fuel ran out |
| Mike McKay, Songa Mercur rig | off Vung Tau, Vietnam; about 16:00-18:00 | **Ruled out.** The track is at least 558 km from his rig |
| Bus driver | Penarik, Setiu; 19:30-20:00 | **Ruled out.** The arcs keep the aircraft at least 337 km away |
| Eight villagers (noise only) | Marang, Terengganu; 17:05-17:35 | **Ruled out.** The track is 45 km away at the closest, beyond hearing |
| Fishermen, Pangkalan Susu (2014) | off Idi, Aceh; 03:30-04:30 on 8 March | **Ruled out.** After the fuel ran out |
| Four police reports, Kelantan | not published | Cannot be tested |
| Rusli Kusmin (2019) | not published | Cannot be tested |

## What it shows

- **The Kelantan reports fit the place and time of the known crossing near Kota Bharu** (17:37 UTC). But the witnesses
  and the police described an aircraft heading north or north-east, and the radar shows it heading west across the
  peninsula. They may have seen MH370 crossing, or another aircraft.
- **Kate Tee is the only sighting after the radar that the satellite data allow.** That is a necessary condition only.
  Her account changed over time: the height went from 10,000-20,000 ft to 2,000-4,000 ft, and "on fire" became
  "couldn't see any fire or flames". The timing comes from a later reconstruction (CAPTION, 2021) that matched her
  account to her boat's GPS log, not from her own first account. The ATSB said it was reviewing her report (JACC,
  24 June 2014), and no result was published.
- **The Maldives and Aceh sightings are ruled out by time alone.** The Maldives military said no radar showed the
  aircraft, and Malaysia's minister said the reports were "not true".
- **McKay's email gives no time.** Even with a two-hour window, the aircraft was never within reach of where he looked.

## Caveats

- Village positions are centres of the named places, good to about ±5 km. Only Kate Tee and the rig have published
  coordinates.
- Local times were converted with each country's time zone. Several reports give only a rough time.
- The Malaysian Safety Investigation Report (2018) does not discuss any of these sightings.
