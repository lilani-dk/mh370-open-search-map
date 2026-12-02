# Pilot-ATC radio clips (audio/atc)

**What:** 12 short clips of the radio exchanges between MH370 and Malaysian air traffic control on 8 March 2014 (MYT),
from KLIA Delivery to the last call, "Good Night Malaysian Three Seven Zero" (01:19:29 MYT = 17:19:29 UTC, 7 March).

**Source:** the recordings the Government of Malaysia released on 1 May 2014, with the preliminary report (reported by
NBC News, https://www.nbcnews.com/storyline/missing-jet/listen-missing-jet-mh370-pilots-talking-air-traffic-control-n94716,
and Global News, https://globalnews.ca/news/1297853/flight-mh370-cockpit-audio-released-for-first-time). The official
release is no longer online at a Malaysian government site; the clips were cut from a full copy of the release (7:06,
AAC 128 kbps, the YouTube upload "FULL AUDIO - MH370 Cockpit-ATC (Official)", https://www.youtube.com/watch?v=lRXYb-eO1ew).
The words are checked against the official transcript: Ministry of Transport Malaysia, MAS 370 Pilot-ATC Radiotelephony
Transcript (https://www.mot.gov.my/en/Kenyataan%20Media%20MH%20370/Audio%20Transcript%20MH370%20Pilot-ATC%20BIT.pdf).

**Limits, read before use:**
- The release is shortened: the silence between exchanges is cut out, so clip lengths say nothing about the time between calls.
- Other aircraft on the same frequencies can be heard in some clips (Delivery, Ground).
- Audio experts said in May 2014 that the release was probably edited (Malay Mail, 3 May 2014,
  https://www.malaymail.com/news/malaysia/2014/05/03/mh370s-audio-releases-likely-edited-experts-say/662653).
- Only Malaysian ATC was released. Ho Chi Minh never heard from MH370; there is no Vietnamese recording of it.
- Tower's first calls (00:35:53-00:36:50 MYT) are mixed with other traffic in the release and are not cut as a clip.

**How the clips were made:** the exchanges were found with a local speech-to-text pass (Whisper small.en, no online
service) and the silences in the file, then matched to the transcript lines and their order. Each clip is mono AAC 40 kbps,
loudness-normalised (EBU R128, -18 LUFS), with an 80 ms fade-in and 120 ms fade-out. Nothing else is changed.

| Clip | Seconds in the 7:06 release | Event | Time (MYT) | Unit |
|---|---|---|---|---|
| r1-delivery-clearance | 51.0-68.2 | R01 route clearance to Beijing | 00:26:39 | KLIA Delivery |
| r2-pushback | 73.3-94.4 | R02 push-back and start | 00:27:27 | Lumpur Ground |
| r3-taxi | 100.4-127.5 | R03 taxi to A11 | 00:32:13 | Lumpur Ground |
| r4-line-up | 331.2-337.4 | R04 line up 32R | 00:38:43 | Lumpur Tower |
| e01-takeoff-clearance | 342.2-349.5 | E01 take-off clearance | 00:40:38 | Lumpur Tower |
| r5-approach-igari | 351.4-375.6 | R05 identified, FL180, direct IGARI | 00:42:05 | Lumpur Approach |
| r6-climb-fl250 | 378.9-390.6 | R06 climb FL250 | 00:46:51 | Lumpur Radar |
| r7-climb-fl350 | 391.9-399.1 | R07 climb FL350 | 00:50:06 | Lumpur Radar |
| e05-maintaining-fl350 | 400.4-406.2 | E05 maintaining FL350 | 01:01:14 | Lumpur Radar |
| e09-maintaining-fl350-again | 408.0-415.0 | E09 maintaining FL350 again | 01:07:55 | Lumpur Radar |
| e11-contact-ho-chi-minh | 416.0-420.6 | E11 contact Ho Chi Minh 120.9 | 01:19:24 | Lumpur Radar (KL ACC) |
| e12-good-night | 420.8-423.4 | E12 "Good Night Malaysian Three Seven Zero" | 01:19:29 | MH370 (to KL ACC) |

Not under this map's CC BY licence (see LICENSE-DATA.md).
