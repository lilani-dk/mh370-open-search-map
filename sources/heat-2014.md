# Geostationary heat search, end of flight (test 1)

**Question.** Did a weather satellite in geostationary orbit see a hot spot (a fire) on the 7th arc around the end of flight,
about 00:19 UTC on 8 March 2014? Nobody had searched these images for heat before; earlier studies (Vasquez, Ulich) looked for
contrails. This is a null test: it can rule out a large fire in clear sky, nothing more.

## Data: which satellite, and why

| Option | What we found | Used |
|---|---|---|
| FY-2D (86.5°E) / FY-2E (105°E), SSEC Data Center (Univ. of Wisconsin) | Archive holds FY-2C/D/E/G, but data are sold: "to get a cost estimate on the purchase of data ... please contact" SSEC ([archive page](https://www.ssec.wisc.edu/datacenter/archive)). Not free. | no |
| Meteosat-7 IODC (57.5°E), EUMETSAT | Needs a EUMETSAT account and has no 3.9 µm channel. Not tried. | no |
| INSAT-3D (82°E), MOSDAC | Needs a MOSDAC account; not tried. | no |
| **MTSAT-2 (145°E), Chiba University CEReS** | Free anonymous FTP, gridded (0.04°, 80-200°E, 60°N-60°S), every image, **with the 3.7 µm channel** (`ftp://mtsat-1r.cr.chiba-u.ac.jp/pub/MTSAT-2/gridded_V2.0/`) | **yes** |

MTSAT-2 has the worst viewing angle of the candidates (it is 40-60° of longitude east of the arc), but it is the only one we
could get free with a shortwave-IR channel. Channels used: **IR4 3.7 µm** (the fire channel) and **IR1 10.8 µm** (window;
clear-sky test and the 3.7-minus-10.8 difference). IR2 12.0 µm was read but not needed. Calibration: JMA's count-to-temperature
tables in each file's headers (identical in all segments).

**Scans that reach the arc** (the archive's hh:01 and 23:14 files are northern half discs and do not):

| File | Type | Scan passes 20°S / 30°S / 40°S (UTC) |
|---|---|---|
| 7 Mar 23:32 | full disc | 23:50 / 23:52 / 23:54 |
| 8 Mar 00:14 | southern half disc | **00:21 / 00:23 / 00:25** |
| 8 Mar 00:32 | full disc | 00:50 / 00:52 / 00:54 |
| 8 Mar 01:32 | full disc | 01:50 / 01:52 / 01:54 |

There is no 01:14 southern scan in the archive. Scan times come from the segment time stamps in the headers (each 275-line
segment's stamp, interpolated by native scan line; uncertainty about ±2 minutes). **The 00:14 half disc scanned the arc 2-5
minutes after the last satellite handshake (00:19:29)**, so the timing was as good as a geostationary imager could give.

Baseline: the same four scans on 13 other nights, 1-6 and 9-15 March 2014 (56 images in all, none missing).
Downloads: `bash tools/mtsat2-dl.sh` (1.3 GB in `data/mtsat2/raw`, git-ignored); reader `src/mtsat2.js`.

## Method (`src/heat-2014.js`)

- **Band:** pixels within ±50 km (and ±150 km) of the ATSB reference 7th arc, arc latitude 20-40°S (17,894 and 54,942 grid
  pixels).
- **Clear sky:** 10.8 µm within 2 K of the warmest 10.8 µm value seen at that pixel in all 56 images (the clear-sea reference),
  and all 8 neighbours clear too (a one-pixel cloud-edge buffer).
- **Spatial anomaly A:** (T3.7 − T10.8) minus the median of the clear pixels in the surrounding 30 × 30 pixels, compared with
  their robust spread (σ).
- **Temporal jump J:** change of T3.7 at the same pixel since the previous scan (both clear), minus the band-wide median change
  (this removes the dawn warming).
- **Candidate:** A ≥ 4σ and A ≥ 1.5 K, and J ≥ 1.5 K (the first scan of a night has no previous one, so only A).
- **False-alarm rate:** the same detector on the 13 baseline nights, counted per clear pixel-scan (a cloudy night has fewer
  chances to false-alarm, so raw counts are not comparable).
- **Synthetic fires:** 150 fires of a known size at 1,000 K injected (as extra 3.7 µm radiance, all in one pixel) into random
  clear band pixels of the 8 March 00:14 and 00:32 images, then the detector re-run.
- **Minimum fire size:** the 3.7 µm rise the detector needs (4σ, at least 1.5 K) turned into a fire fraction of the pixel with
  Planck's law at 3.75 µm, times the MTSAT-2 footprint at the arc (4 km at nadir, stretched by range and viewing angle).

## Results (`sources/heat-2014.json`)

**The arc was almost entirely under cloud.** Only about 7 % of the ±50 km band was clear in each of the four scans (7.2 %,
7.1 %, 8.1 %, 7.5 %). At 00:23 (the 00:14 scan) the clear sky was only at the north end: 50 % clear at 20°S, 37 % at 22.5°S,
8 % at 25°S, and **0 % from 27.5°S to 40°S**. An infrared imager cannot see through cloud, so for 27.5-40°S this test has
**no data**: a fire under the cloud deck could not have been seen by any infrared satellite.

**No candidate in the ±50 km band on the night of 7/8 March.** In the ±150 km band there were 5, and none is credible:

| Scan | Position | Distance from arc | A | Note |
|---|---|---|---|---|
| 23:32 (23:52) | 30.34°S 96.62°E | 101 km | 2.0 K | before the end of flight; next to cloud |
| 00:32 (00:52) | 30.22°S 96.34°E | 130 km | 3.6 K | next to cloud |
| 01:32 (01:51) | 21.86-22.26°S 101.9-102.1°E (3 pixels) | 141-149 km | 9.5-11.2 K | next to cloud, 90 minutes after the end of flight, 3.7 µm 306-308 K: sunlit cloud edge |

All 5 touch a cloudy pixel (the edge buffer is only one pixel), and they look like the false alarms on the baseline nights.

**False alarms on the baseline nights** (±50 km band): 0 to 530 per night (mean 79), **9.6 per 1,000 clear pixel-scans**
pooled (±150 km: 8.6). Per night the rate swings from 0 to 38 per 1,000; the noisy nights have big clear areas at dawn (sunlight
reflected at 3.7 µm, broken cloud). 46 % of the 2,889 baseline candidates (±150 km) sit within 2 pixels of cloud, and the 01:32 scan (sun higher)
gives the most. With 5,350 clear pixel-scans on 8 March, the pooled rate predicts about 52 false alarms in the ±50 km band
(about 12 at the median night's rate). **We saw 0.** So nothing on the target night stands out; if anything, it was quieter
than usual. A rank: 14th of 14 nights in the ±50 km band, 12th of 14 in the ±150 km band (1 = most candidates).

**Noise.** The robust σ of the spatial anomaly was 0.49 K (23:52), 1.0 K (00:23), 1.1 K (00:52) and 1.8 K (01:52); of the
temporal jump 1.0-1.7 K. This is scene noise (dawn sunlight at 3.7 µm, thin cloud, sea-surface structure), much larger than
the instrument's own noise (the 3.7 µm count step is about 0.07 K near 290 K).

**What size of fire could it have seen?** At the arc the MTSAT-2 footprint is 29 km² at 20°S (viewing angle 51°), 39 km² at
30°S (61°), 51 km² at 35°S (68°) and 86 km² at 40°S (76°).

| Arc | Footprint | Clear at 00:23 | 3.7 µm rise needed | Minimum fire, 800 / 1,000 / 1,200 K |
|---|---|---|---|---|
| 20°S | 28.5 km² | 50 % | 4.6 K | 1,900 / 730 / 380 m² |
| 22.5°S | 30.2 km² | 37 % | 3.8 K | 1,700 / 640 / 330 m² |
| 25°S | 32.4 km² | 8 % | 1.9 K | 890 / 340 / 170 m² |
| 27.5-40°S | 35-86 km² | 0 % | no data (cloud) | no data |

Synthetic fires at 1,000 K, recovered by the detector (00:14 / 00:32 scans): 100 m² 0 % / 0 %; 300 m² 3 % / 5 %; 1,000 m²
51 % / 41 %; 3,000 m² 66 % / 72 %; 10,000 m² 65 % / 76 %. Where the pixel was also clear in the previous scan (needed for the
jump test): 1,000 m² 78 % / 68 %, 3,000 and 10,000 m² 100 %. **So in the clear patches this test would very probably have seen
a fire of about 3,000 m² or more burning during the scan, and about half of 1,000 m² fires.** The calculation is optimistic: the
fire was put in one pixel (a real sensor spreads it over its neighbours) and the 3.7 µm absorption along the long slant path
was ignored; both raise the threshold, perhaps two- to fourfold. Our earlier rough scaling from MODIS (~10,000 m², in
`reports/MH370 satellite sensor coverage.md`) is the conservative end of the same range.

**A residual-fuel fire was expected to be far below this.** With the tanks empty, perhaps tens to a few hundred kilograms of
fuel was left, giving a fire of tens to a few hundred square metres that lasts seconds to minutes. Even in clear sky that is
below the 1,000-3,000 m² this data can detect, and it had to still be burning at 00:21-00:25 when the scan passed. And most of
the arc, including all of 27.5-40°S, was under cloud.

## Limits

- One satellite only, with the worst viewing angle of the candidates (51-76°). FY-2D/E and INSAT-3D would see the arc at
  ~35-40° with smaller pixels, but they are not free (SSEC sells FY-2) or need an account (MOSDAC); not tried.
- Four scans in the window; no 01:14 southern scan. Between scans (about 30-60 minutes) a short fire is simply not observed.
- Clear sky is decided from 10.8 µm only; thin cirrus and low cloud near sea temperature can pass as clear (that is where many
  false alarms come from). Infrared cannot see under cloud at all, so cloudy latitudes are "no data", not "no fire".
- Thresholds (4σ, 1.5 K, 2 K clear test) are our choice; the per-night candidate counts are reported so others can re-cut them.
- The gridded product is resampled from the native image by CEReS; small fires may be smeared or shifted by up to a pixel.
- Synthetic fires: one pixel, one temperature (1,000 K), no transmission loss, so they are easier to see than real ones.
- **Result: a null.** No hot spot in clear sky on the arc, and nothing the detector found on 8 March stands out from 13 ordinary
  nights. This cannot say "there was no fire": the likely fire was too small, too short, and mostly under cloud.

Run: `bash tools/mtsat2-dl.sh`, then `node src/heat-2014.js` (about 5 minutes; caches cropped images in `data/mtsat2/crop`).
