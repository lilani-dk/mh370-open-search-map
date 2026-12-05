# Licence for the map layers

The code in this repository is under the MIT licence (`LICENSE`).

The map layers in `layers/` are under **Creative Commons Attribution 4.0 International (CC BY 4.0)**,
https://creativecommons.org/licenses/by/4.0/.

- Layers with `method: "official"` are Geoscience Australia data, © the Governments of Australia, Malaysia and the People's
  Republic of China, released under CC BY 4.0. Attribute them to those governments.
- Layers we traced or derived (`method: "traced"`, `"derived"`, `"approximate"`) are CC BY 4.0, "MH370 open search map
  (lilani-dk)", and where they are built from the official data, also attribute the governments as above.

Each feature's `source`, `traced_from` or `derived_from` property says what it was built from.

## Screenshots, recordings and pictures of the pages

Screenshots, screen recordings and clips of the map and of the site's pages (including the 3D scenes and diagrams), and the
ready-made pictures in `media/img/`, are also under CC BY 4.0: credit "MH370 Open Search Map,
lilani-dk.github.io/mh370-open-search-map (CC BY 4.0)". The pictures, photos and recordings listed below keep their own
rights, and the base maps (GEBCO, Esri, NASA GIBS) keep their own credits, which should stay visible. The Media page
(`media/`) has the credit lines and how to embed the map.

## Pictures not under CC BY

Popup pictures carry their own credit in the feature's `image_credit` property and keep their own rights. The debris photos
in `images/debris/` are the ATSB's own (CC BY 3.0 AU, https://creativecommons.org/licenses/by/3.0/au/) or Geoscience
Australia's (item 5, CC BY 4.0); attribute them as their `image_credit` says. Debris photos held by third parties are not
hosted, only linked (`picture_link`). One picture is not freely licensed at all:

- `images/ship/armada-86-05.webp` and `armada-86-05-full.webp`: photo of ARMADA 86 05, © Simon Oates, via MarineTraffic
  (https://www.marinetraffic.com/en/ais/details/ships/shipid:9754405). Shown with credit; no freely licensed photo of the ship
  exists. It is **not** covered by CC BY 4.0 or the MIT licence: do not reuse it without the photographer's permission. It
  will be removed if the photographer asks.

## Radio recordings not under CC BY

`audio/atc/*.m4a` are short clips of the pilot-air traffic control radio recordings of MH370 that the Government of
Malaysia released on 1 May 2014. They are quoted, one clip per exchange, to document the flight next to the official
transcript; see `sources/atc-audio.md` for where each clip comes from. They are **not** covered by CC BY 4.0 or the MIT
licence and keep their own rights. They will be removed if the rights holder asks.
