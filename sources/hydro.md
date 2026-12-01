# Underwater sound: could the impact be heard, and was it? (phase 2)

**Question.** Did any underwater microphone record MH370 hitting the sea, and if not, what does the silence tell us?

## What exists

- **CTBTO hydrophones** HA01 (Cape Leeuwin, ~1,050 m deep) and HA08S (Diego Garcia) were the only nuclear-test monitoring
  hydrophones working in the Indian Ocean that morning (Curtin report 2014-30). Their data is **not public**: research access
  goes through the CTBTO's vDEC under a contract that forbids passing the data on.
- **IMOS / Curtin sea-noise loggers** were recording on the Australian margin: two in Perth Canyon (sets 3315 and 3376, 450 m,
  3 km apart) and one at Scott Reef (3250, 216 m). Each records 5 minutes in every 15 at 6 kHz. Their recordings of
  8-9 March 2014 are **public** (CC BY 4.0): https://imos-data.s3-ap-southeast-2.amazonaws.com/IMOS/ANMN/Acoustic/MH370.zip
  (566 MB, with calibration, clock-corrected file times, a reader and Curtin's reports).
- **Published analyses.** Curtin (Duncan, Gavrilov & McCauley, report 2014-30 for ATSB, and a Scott Reef follow-up of
  4 September 2014) found one clear signal, at Perth Canyon 01:33:44 and HA01 01:34:50 UTC, bearing 301.6° from HA01, and
  concluded its source does not lie on the 7th arc and was probably geological (Carlsberg Ridge area). Kadri (Cardiff
  University; Sci. Rep. 7:13949, 2017; Sci. Rep. 14:10102, 2024) found a weak candidate at HA01 around 00:52-00:54 UTC on a
  bearing of 306°, which meets the 7th arc 1,586 km away; it would mean the aircraft hit the sea some 15 minutes after its
  last transmission. Kadri argues a crash on the 7th arc should have been heard at HA01 at least.
- **Physics** (Curtin 2014-30, p.27). A sound made at the sea surface goes down steeply; it only reaches the deep sound
  channel (axis ~800-1,200 m), and so travels thousands of km, when the seabed at the source is shallow and slopes down
  towards the receiver. Over deep, flat seabed an impact would be much weaker at long range. Kadri disagrees in part,
  pointing to past crashes heard beyond 3,000 km.

## What we did (all reproducible, `src/hydro-*.js`)

1. **Reader** for the logger files (`src/hydro-read.js`, a port of the pack's Matlab reader).
2. **Scan** of every recording from 00:00 to 02:30 UTC on 8 March (`src/hydro-scan.js`): sound levels every 0.5 s in
   8-30, 30-100 and 100-300 Hz; a transient is a run of at least 2 s at least 6 dB above that file's median; a spectrogram
   of every file for checking by eye.
3. **Positive control:** the scan finds Curtin's signal at Perth Canyon at **01:33:39 UTC** (8-30 Hz, 13.5 s, +15 dB), five
   seconds from Curtin's 01:33:44. The method sees real distant sounds.
4. **The 7th arc, point by point** (`src/hydro-arc.js`, 20-40°S every 0.05°): water depth and slope from ETOPO 2022
   (15" grid); coupling counted as good when the shallowest water within 20 km is under 2,000 m and the seabed deepens
   towards Perth Canyon over the first 100 km; the arrival time at Perth Canyon at 1.475-1.495 km/s for a fast end (impact
   00:19:30-00:22:00 UTC) and a long glide (to 00:35); the share of that time the two loggers recorded; any transient in it.

## What we found

- **Perth Canyon was quiet.** From 00:00 to 02:20 UTC the only sound standing out is Curtin's 01:33 signal, plus one short
  one at 02:24 UTC (logger 3376). Scott Reef, in 216 m of water on a reef, is full of local low-frequency noise (waves, fish,
  whales) and cannot be used this way.
- **Kadri's 2024 candidate.** On the 306° bearing the arc lies at 25.8°S 101.4°E. A sound made there at 00:34-00:37 UTC would
  have reached Perth Canyon between **00:50:29 and 00:54:01 UTC**. Logger 3376 recorded that **whole window**
  (00:50:03-00:55:10) and nothing stands out, by the detector or by eye. This argues against the candidate being an impact
  on the arc, but does not rule it out: HA01 sits in the sound channel and is more sensitive, and a sound that was faint at
  HA01 could stay below Perth Canyon's background.
- **Where the silence means something.** Only a few short stretches of the arc combine good coupling towards Perth Canyon
  with full recording for a fast end: about **21.8-21.95°S** and **28.6-29.8°S** (on the flanks of ridges and plateaus).
  Nothing was heard, so an impact there is somewhat less likely. Around 31.5-32°S coupling is good but recording was
  partial.
- **Where it means nothing.** Everywhere else, including the whole 33-39°S core of the official searches and our suggested
  area (35.25-36.2°S), the water is 3,000-4,500 m deep and the seabed does not slope towards Perth Canyon: an impact there
  would hardly have reached the sound channel, so silence at Perth Canyon is what we would expect either way.

## Limits

- The coupling rule is a simple reading of Curtin's criterion, not a propagation model; ridges along the path (Broken
  Ridge, Naturaliste Plateau) can also block sound and are not modelled.
- "Nothing heard" means nothing at least 6 dB above the file's background for 2 s; a weaker arrival could be missed.
- The loggers' clocks are drift-corrected by Curtin to about a second; arrival times carry the sound-speed range (±0.7 %).

## What could be done

1. **Ask for HA01 and HA08S through the CTBTO vDEC** (a university partner is needed). With HA01's own recording, the same
   point-by-point check can be done with the more sensitive station, for the whole arc and for gliding ends.
2. **A proper propagation model** (e.g. parabolic equation along each arc-to-receiver path with real bathymetry and sound
   speed), as Curtin did for one bearing, to replace the simple coupling rule.
3. **Kadri's proposal**: small calibrated explosions along the arc, recorded at HA01 and Perth Canyon, would show directly
   which parts of the arc can be heard.

Layer: "Underwater sound: what Perth Canyon could hear (2014)". Data: IMOS / Curtin University CMST (CC BY 4.0).
