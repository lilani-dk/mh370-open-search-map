# The 2014-17 search's sonar contacts (official, Class 1 and 2)

*Frederik Lilani and Claude, 1 December 2026. Script: `src/sonar-contacts.js`. Layer: `layers/sonar-contacts-2014-17.geojson`
(kind `sonar-contact`). Comparison with our automated re-scan: `data/sonar-scan/contacts-match.json` and
`sources/sonar-scan.md`.*

## What this is

Geoscience Australia publishes the 2014-17 search's Class 1 and Class 2 sonar contacts as a public ArcGIS layer, "MH370
Phase 2 contacts", made for its story map "The data behind the search for MH370". It holds **43 points: 2 Class 1, 41
Class 2**. That is exactly the "2 level 1, 41 level 2" count in the ATSB final report, so it looks like the complete
Class 1/2 list.

- Service: https://services1.arcgis.com/wfNKYeHsOyaFyPw3/arcgis/rest/services/MH370_Phase_2_contacts/FeatureServer/0
- Item: https://www.arcgis.com/home/item.html?id=53b12c81b3024726936859b84fa6692a (owner `geoscienceaustralia`, created
  15 May 2018, modified 12 Oct 2026)
- Licence as GA states it on the item: "© Commonwealth of Australia (Geoscience Australia) 2018. With the exception of
  the Commonwealth Coat of Arms and where otherwise noted, this product is provided under a Creative Commons Attribution
  4.0 International Licence."
- **GA: "Positions are indicative only."**

## What the classes mean

- GA (item description): "Classification three were of some interest but were of low probability of being significant
  to the search. Classification two were of more interest but were still unlikely to be significant to the search.
  Classification one were of high interest and warranted further investigation."
- ATSB, *The Operational Search for MH370* (3 Oct 2017), p. 90, as quoted in the research note "MH370 sonar flag 33":
  level 3 contacts were "marked but assessed as unlikely to be related to the aircraft", level 2 "only possibly", and
  level 1 "of high interest". There were **618 level 3, 41 level 2 and 2 level 1** contacts; the two level 1 contacts
  were a shipwreck and a rock field.
- **The 618 Class 3 contacts are not public.** GA's MH370 FAQ says the full contacts database is on NCI; the NCI
  holdings for the MH370 data were decommissioned in April 2025 (`SOURCES.md`), and nothing equivalent is online.

## What each point carries

`layers/sonar-contacts-2014-17.geojson` keeps GA's fields in plain words:

- `what` (e.g. "2014-17 search contact FE0194: Class 2"), `class`, `contact_id`, `contact_name`;
- `description`: the analyst's remark, as given;
- `size`: width, length, height and shadow in metres, where given;
- `system`: vessel and sonar, read from the source file name (e.g. "Fugro Equator, deep-tow side-scan (towfish
  Spero)", "Havila Harmony, Hugin AUV Echo Surveyor VII side-scan", "Go Phoenix, synthetic aperture sonar");
- `date`: from the source file name (YYYYMMDD). GA's TIME field mixes month/day and day/month orders, so it is used only
  when the file name has no date;
- `range_m` (distance from the towfish), `fish_height_m`, `block`;
- `follow_up`: the re-acquisition field in plain words (AUV re-survey round, ROV dive number), plus
  `reacquisition_as_given`;
- `source_file`, `position_basis`, `method: official`, `source`, `licence`.

By class and follow-up:
- Class 1: 2 contacts, both re-surveyed by AUV.
- Class 2: 41 contacts. 13 were visited by ROV (2 of them also re-surveyed by AUV), 15 were re-surveyed by AUV only,
  and 13 have no follow-up listed.

## Checks against things we know

- **Both 19th-century wrecks are in the list**, 0.04 km from the WA Museum positions:
  - IOS-001 (wooden sailing ship) = **FE0019** (Class 1, Fugro Equator deep-tow, 10 Mar 2015). Its description reads
    "Large cluster of small bright contacts on seemingly flat terrain. Appears to follow strike of a very low ridge so
    probably outcropping rocks". The AUV follow-up found a shipwreck. The analyst's first guess was rock, which shows
    how close the two look at search resolution.
  - IOS-002 (iron sailing ship) = **HH0009** (Class 2, Havila Harmony AUV, 19 Dec 2015, ROV dive 13).
- The other Class 1 contact, **FS0056** ("Series of scattered contacts, interpreted by this reviewer as rock"), is the
  rock field the ATSB mentions.
- FE0116 (Class 2, Fugro Equator, 20 Aug 2015, 35.706°S 92.312°E, "cluster of small high reflective contacts") is the
  "debris field" Williamson & Associates pointed to in 2015; the ATSB answered that it was geology.

## Comparison with our automated re-scan (5 m mosaics)

- **None of our 40 triaged top flags is within 2 km of an official contact.** The nearest is 2.98 km. So the
  "unexplained" flags are not Class 1 or 2 contacts. Whether any was logged as Class 3 cannot be checked.
- **Recall: our detector (score ≥ 12) has a flag within 0.5 km of 7 of the 43 contacts, and within 1 km of 12.**
  Random placement at our flag density (about 0.03 per km²) would give about 2% within 0.5 km and 9% within 1 km. So the
  5 m scan picks up more contacts than chance, but only about one in six. Most contacts are a few metres across and were
  found at full resolution; at 5 m they disappear. This is the same limit the controls show, now on 43 real cases.
- Contacts our scan does pick up (within 0.5 km): FE0002, FE0090, HH0009 (IOS-002), FD0301, FE0019 (IOS-001), FE0086 and
  FE0116.
