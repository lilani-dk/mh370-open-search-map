// The Globe view (owner chose CesiumJS with a 3D seabed, 2026-12-01). index.html loads this file after Cesium.js the first
// time Globe is opened. It uses index.html's top-level state and helpers (active, byFile, style(), popup(), eventPopup(),
// fetchGJ(), baseId, BASES, GEBCO, ESRI, CANVAS, TRACK, gibs(), gibsUrl(), modisDay(), OCEAN, oceanUrls(), oceanDay(), oceanPick(), GIBS_ACK, glossify(), esc(), fmt(), NEAR,
// FRESH, map, defaultPad()), so the globe always shows the layers that are on, in their flat-map colours, with the same
// popups. Seabed: our own heightmap tiles (src/terrain.js -> web/terrain/), drawn with an exaggeration the visitor sets.
// Flat map only for now: the time slider (only "Day and night" follows it here), the measuring tool and the flight's label boxes (the globe shows their dots).
'use strict';
window.G = (() => {
  const C = Cesium, D2R = Math.PI / 180, N = 65;
  const host = document.getElementById('globe'), pp = document.getElementById('gpp'), ppBody = pp.querySelector('.gppc');
  let widget = null, scene = null, camera = null, opened = false;

  // ---- seabed terrain: 65 x 65 heights per tile in Cesium's geographic scheme; see src/terrain.js for the file format
  let tmeta = { built: '', roots: [[1, 0]] };
  const tmetaP = fetch('web/terrain/index.json', FRESH).then(r => r.json()).then(m => { tmeta = m; }).catch(() => {});
  const flatTile = () => new C.HeightmapTerrainData({ buffer: new Int16Array(N * N), width: N, height: N, childTileMask: 0 });
  async function decode(buf) {
    let u = new Uint8Array(buf);
    if (u[0] === 0x1f && u[1] === 0x8b) u = new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    const NN = N * N, h = new Int16Array(NN);
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const i = r * N + c, z = u[2 + i] | (u[2 + NN + i] << 8), e = z & 1 ? -((z + 1) >> 1) : z >> 1;
      h[i] = (r && c ? h[i - 1] + h[i - N] - h[i - N - 1] : c ? h[i - 1] : r ? h[i - N] : 0) + e;
    }
    return { h, mask: u[1] };
  }
  class SeabedTerrain {
    constructor() {
      this.tilingScheme = new C.GeographicTilingScheme();
      this.errorEvent = new C.Event();
      this.credit = new C.Credit('Seabed: ETOPO 2022 (NOAA NCEI), MH370 bathymetry 150 m (Geoscience Australia, CC BY 4.0)');
      this.hasWaterMask = false; this.hasVertexNormals = false; this.availability = undefined; this.ready = true;
      this._e0 = C.TerrainProvider.getEstimatedLevelZeroGeometricErrorForAHeightmap(this.tilingScheme.ellipsoid, N, this.tilingScheme.getNumberOfXTilesAtLevel(0));
      this.tiles = 0;   // tiles loaded (for the tests)
    }
    getLevelMaximumGeometricError(level) { return this._e0 / (1 << level); }
    getTileDataAvailable() { return undefined; }   // each tile's child mask says which children exist
    loadTileDataAvailability() { return undefined; }
    requestTileGeometry(x, y, level) {
      return tmetaP.then(() => {
        if (level === 0 && !tmeta.roots.some(([a, b]) => a === x && b === y)) return flatTile();   // outside the region: the ellipsoid
        return fetch(`web/terrain/${level}/${x}/${y}.bin?v=${tmeta.built}`).then(r => r.ok ? r.arrayBuffer() : null)
          .then(b => b ? decode(b) : null)
          .then(t => { if (!t) return flatTile(); this.tiles++; return new C.HeightmapTerrainData({ buffer: t.h, width: N, height: N, childTileMask: t.mask }); }, () => flatTile());
      });
    }
  }

  // the true depth (m) at a point, from the finest of our tiles that covers it (bilinear), for the dots on the seabed:
  // they are placed at depth × exaggeration ourselves (Cesium's clamping lags behind exaggeration changes)
  const tget = {};
  const tileData = (L, x, y) => tget[`${L}/${x}/${y}`] ||= fetch(`web/terrain/${L}/${x}/${y}.bin?v=${tmeta.built}`).then(r => r.ok ? r.arrayBuffer() : null).then(b => b && decode(b)).catch(() => null);
  async function depthAt(lon, lat) {
    await tmetaP;
    let L = 0, x = lon < 0 ? 0 : 1, y = 0;
    if (!tmeta.roots.some(([a, b]) => a === x && b === y)) return 0;
    let t = await tileData(0, x, y); if (!t) return 0;
    for (;;) {
      const d = 180 / 2 ** L, w = -180 + x * d, n = 90 - y * d, cx = lon >= w + d / 2 ? 1 : 0, cy = lat < n - d / 2 ? 1 : 0, bit = cy ? (cx ? 2 : 1) : (cx ? 8 : 4);
      if (!(t.mask & bit)) break;
      const c = await tileData(L + 1, 2 * x + cx, 2 * y + cy); if (!c) break;
      L++; x = 2 * x + cx; y = 2 * y + cy; t = c;
    }
    const d = 180 / 2 ** L, w = -180 + x * d, n = 90 - y * d, fx = Math.min(N - 1.001, Math.max(0, (lon - w) / d * (N - 1))), fy = Math.min(N - 1.001, Math.max(0, (n - lat) / d * (N - 1)));
    const c0 = Math.floor(fx), r0 = Math.floor(fy), ax = fx - c0, ay = fy - r0, h = t.h, i = r0 * N + c0;
    return (h[i] * (1 - ax) + h[i + 1] * ax) * (1 - ay) + (h[i + N] * (1 - ax) + h[i + N + 1] * ax) * ay;
  }
  const deepDots = [];   // seabed dots: { e, lon, lat, h }
  const placeDots = list => { const x = scene ? scene.verticalExaggeration : exagNow();
    for (const o of list) o.e.position = new C.ConstantPositionProperty(C.Cartesian3.fromDegrees(o.lon, o.lat, o.h * x)); };

  // ---- background maps: the same free maps as the flat map
  const ESRI_CREDIT = { dark: CANVAS, light: CANVAS, satellite: 'Imagery &copy; Esri, Maxar, Earthstar Geographics', ocean: 'Tiles &copy; Esri, GEBCO, NOAA, National Geographic, Garmin, HERE and others' };
  const gebco = (layers, png) => new C.WebMapServiceImageryProvider({ url: 'https://wms.gebco.net/mapserv', layers, tileWidth: 512, tileHeight: 512, maximumLevel: 10,
    parameters: png ? { format: 'image/png', transparent: true } : { format: 'image/jpeg' }, credit: new C.Credit(GEBCO) });
  function baseProvider(id) {
    if (id === 'relief' || id === 'depth') return gebco(id === 'relief' ? 'GEBCO_LATEST' : 'GEBCO_LATEST_2');
    const [p, max] = { dark: ['Canvas/World_Dark_Gray_Base', 16], light: ['Canvas/World_Light_Gray_Base', 16], satellite: ['World_Imagery', 13], ocean: ['Ocean/World_Ocean_Base', 10] }[id] || ['Ocean/World_Ocean_Base', 10];
    return new C.UrlTemplateImageryProvider({ url: ESRI + p + '/MapServer/tile/{z}/{y}/{x}', maximumLevel: max, credit: new C.Credit(ESRI_CREDIT[id] || ESRI_CREDIT.ocean) });
  }
  let baseL = null, measL = null, baseKey = '';
  function base() {
    if (!widget) return;
    const want = baseId + ($('#measured').checked ? '+m' : '');
    if (want === baseKey) return; baseKey = want;
    const IL = scene.globe.imageryLayers;
    if (baseL) IL.remove(baseL, true); if (measL) IL.remove(measL, true); measL = null;
    baseL = IL.addImageryProvider(baseProvider(baseId), 0);
    if ($('#measured').checked) { measL = IL.addImageryProvider(gebco('GEBCO_LATEST_3', true), 1); measL.alpha = .9; }
    scene.requestRender();
  }

  // ---- layers: each file at a detail level becomes a data source, built once, shown while its layer is on
  const LV = z => z <= 7 ? 'lo' : z <= 9 ? 'mid' : 'hi';   // the light copies; the full files are too heavy for a globe
  // on the seabed (draped on the terrain): the sonar searches, their contacts and flags, the steep slopes, the search zones
  const SEABED = /^(atsb-|sonar-|steep-|oi-2018-(sites|coverage)|oi-2025-zone)/;
  const colours = {};
  const col = (c, a = 1) => colours[c + '|' + a] ||= C.Color.fromCssColorString(c || '#3388ff').withAlpha(a);
  const mats = {};
  function lineMat(s) {
    const c = s.color || '#3388ff', a = s.opacity ?? 1, d = s.dashArray ? String(s.dashArray).split(/[ ,]+/).map(Number) : null, k = c + a + (d || '');
    if (mats[k]) return mats[k];
    if (!d) return mats[k] = new C.ColorMaterialProperty(col(c, a));
    const on = d[0], off = d[1] ?? d[0], bits = Math.max(1, Math.min(15, Math.round(16 * on / (on + off))));
    return mats[k] = new C.PolylineDashMaterialProperty({ color: col(c, a), gapColor: C.Color.TRANSPARENT, dashLength: Math.max(6, (on + off) * 1.6), dashPattern: ((1 << bits) - 1) << (16 - bits) });
  }
  const fillMat = (c, a) => mats['f' + c + a] ||= new C.ColorMaterialProperty(col(c, a));
  const xy = ring => C.Cartesian3.fromDegreesArray(ring.flatMap(p => [p[0], p[1]]));
  const SHIP = (h, old) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="26" height="26"><path d="M12 2 L17 9 L17 21 L7 21 L7 9 Z" fill="${old ? '#adb5bd' : '#fab005'}" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/><circle cx="12" cy="13" r="2.2" fill="#111"/></svg>`);
  // the satellite of the arcs (owner 2026-12-04): drawn lower than its true 35,794 km so it is in view (owner's choice; at
  // the true height it is mostly behind the camera), and labelled so; a dashed line down to the point under it, and lines
  // to points on the 7th arc (the reference), as on the arcs page
  const SAT_DRAWN_KM = 7000;
  const SAT = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="64" height="64"><g stroke="#111" stroke-width="1.2" stroke-linejoin="round"><rect x="1.5" y="12" width="9" height="8" rx="1" fill="#7c3aed"/><rect x="21.5" y="12" width="9" height="8" rx="1" fill="#7c3aed"/><path d="M10.5 16h2M19.5 16h2" fill="none"/><rect x="12.5" y="11.5" width="7" height="9" rx="1.2" fill="#e9d5ff"/><path d="M16 11.5V8" fill="none"/><ellipse cx="16" cy="7" rx="3.2" ry="1.6" fill="#fff"/></g><path d="M6 12v8M26 12v8" stroke="#c4b5fd" stroke-width=".8"/></svg>');
  function satellite(ground, base, p, add, [lon, lat]) {
    const up = C.Cartesian3.fromDegrees(lon, lat, SAT_DRAWN_KM * 1000);
    add({ position: ground, point: { ...base, pixelSize: 8, color: col('#a855f7'), outlineColor: C.Color.WHITE, outlineWidth: 2 } }, p);
    // the line down as short solid pieces: Cesium's dash material is translucent and can vanish against the space background
    for (let i = 0, n = 28; i < n; i++) add({ polyline: { positions: [C.Cartesian3.lerp(ground, up, i / n, new C.Cartesian3()), C.Cartesian3.lerp(ground, up, (i + .55) / n, new C.Cartesian3())],
      width: 1.5, arcType: C.ArcType.NONE, material: lineMat({ color: '#c4b5fd' }) } }, p);
    const e = add({ position: up, billboard: { ...base, image: SAT, width: 34, height: 34 },
      label: { ...base, text: `${p.name}\n${p.height_km.toLocaleString('en')} km up (drawn lower)`, font: '500 12px Inter, system-ui, sans-serif', fillColor: C.Color.WHITE, showBackground: true,
        backgroundColor: col('#0f141e', .8), backgroundPadding: new C.Cartesian2(6, 3), horizontalOrigin: C.HorizontalOrigin.LEFT, pixelOffset: new C.Cartesian2(21, 0) } }, p);
    fetchGJ('arc7.geojson', 'lo').then(gj => {
      const f = gj.features.find(x => x.properties.layer === 'arc7-atsb-reference'); if (!f) return;
      const c = f.geometry.coordinates, ray = { color: '#a3365f' };
      for (const i of [0, Math.round((c.length - 1) / 3), Math.round(2 * (c.length - 1) / 3), c.length - 1])
        add({ polyline: { positions: [up, C.Cartesian3.fromDegrees(c[i][0], c[i][1], 0)], width: 1.5, arcType: C.ArcType.NONE, material: lineMat(ray) } }, p);
      scene && scene.requestRender();
    }).catch(() => {});
    return e;
  }
  function make(gj, file, l) {
    const ds = new C.CustomDataSource(file), E = ds.entities, seabed = SEABED.test(file), colour = l.colour;
    const props = f => f.properties.shared !== undefined ? gj.shared[f.properties.shared] : f.properties;
    const dots = ds._dots = [];
    E.suspendEvents();
    const add = (o, p, ev) => { const e = E.add(o); e._p = p; e._file = file; e._seabed = seabed; e._event = ev; return e; };
    const line = (coords, s, p) => { if (s.stroke === false || s.weight === 0 || coords.length < 2) return;
      add({ polyline: { positions: xy(coords), width: s.weight ?? 3, material: lineMat(s), clampToGround: seabed, arcType: C.ArcType.GEODESIC } }, p); };
    const poly = (rings, s, p) => {
      const fo = s.fillOpacity ?? .2;
      if (s.fill !== false && fo > 0) add({ polygon: { hierarchy: new C.PolygonHierarchy(xy(rings[0]), rings.slice(1).map(r => new C.PolygonHierarchy(xy(r)))),
        material: fillMat(s.fillColor || s.color, fo), height: seabed ? undefined : 0, classificationType: seabed ? C.ClassificationType.TERRAIN : undefined, outline: false } }, p);
      for (const r of rings) line(r, s, p);
    };
    const point = (c, s, p, f) => {
      const position = C.Cartesian3.fromDegrees(c[0], c[1], 0), base = { disableDepthTestDistance: Number.POSITIVE_INFINITY };
      if (seabed) { const o = { lon: c[0], lat: c[1], h: 0 }; dots.push(o); const ad = add; return pointBody(position, base, s, p, f, (opt, pp2, ev) => (o.e = ad(opt, pp2, ev))); }
      return pointBody(position, base, s, p, f, add);
    };
    const pointBody = (position, base, s, p, f, add) => {
      if (f.properties.kind === 'event') { const [tc] = TRACK[p.type] || ['#888'];
        return add({ position, point: { ...base, pixelSize: 14, color: col(tc), outlineColor: C.Color.WHITE, outlineWidth: 2.5 } }, p, true); }
      if (p.kind === 'ship-now') { const old = p.age_days > 7 || p.method === 'read by hand';
        return add({ position, billboard: { ...base, image: SHIP(p.heading_deg, old), width: 26, height: 26, rotation: -(p.heading_deg || 0) * D2R },
          label: { ...base, text: p.ship || '', font: '500 12px Inter, system-ui, sans-serif', fillColor: col(old ? '#ced4da' : '#ffffff'), showBackground: true,
            backgroundColor: col('#0f141e', .8), backgroundPadding: new C.Cartesian2(6, 3), horizontalOrigin: C.HorizontalOrigin.LEFT, pixelOffset: new C.Cartesian2(17, 0) } }, p); }
      if (p.kind === 'satellite') return satellite(position, base, p, add, f.geometry.coordinates);
      if (p.kind === 'undersea-name') { const km = gazKm(p); if (km < 60) return;   // sea-floor names (Map aids): the larger features, from closer for smaller ones
        return add({ position, label: { text: p.label, font: 'italic 500 13px Inter, system-ui, sans-serif', fillColor: col('#e4dfff'), outlineColor: col('#0b1020', .9), outlineWidth: 3,
          style: C.LabelStyle.FILL_AND_OUTLINE, distanceDisplayCondition: new C.DistanceDisplayCondition(0, km * 9000) } }, p); }
      const r = s.radius ?? 6;
      return add({ position, point: { ...base, pixelSize: 2 * r, color: col(s.fillColor || s.color, s.fillOpacity ?? .2), outlineColor: col(s.color || '#3388ff', s.opacity ?? 1), outlineWidth: s.weight ?? 3 } }, p);
    };
    for (const f of gj.features) {
      const g = f.geometry; if (!g) continue;
      const p = props(f), s = style(colour, p) || {};
      if (g.type === 'Point') point(g.coordinates, s, p, f);
      else if (g.type === 'MultiPoint') g.coordinates.forEach(c => point(c, s, p, f));
      else if (g.type === 'LineString') line(g.coordinates, s, p);
      else if (g.type === 'MultiLineString') g.coordinates.forEach(c => line(c, s, p));
      else if (g.type === 'Polygon') poly(g.coordinates, s, p);
      else if (g.type === 'MultiPolygon') g.coordinates.forEach(c => poly(c, s, p));
    }
    E.resumeEvents();
    return ds;
  }
  const built = {};
  const dsFor = (file, l, lv) => built[lv + '/' + file] ||= fetchGJ(file, lv).then(async gj => { const ds = make(gj, file, l); ds.show = false;
    // seabed dots: shown once their depth is known (the lines and areas do not wait for them)
    if (ds._dots.length) { for (const o of ds._dots) o.e.show = false; loading++;
      Promise.all(ds._dots.map(async o => { o.h = await depthAt(o.lon, o.lat); })).then(() => { placeDots(ds._dots); for (const o of ds._dots) o.e.show = true; deepDots.push(...ds._dots); })
        .finally(() => { loading--; kick(); }); }
    return widget.dataSources.add(ds); })
    .catch(e => { delete built[lv + '/' + file]; throw e; });
  async function partsFor(l, lv) {
    if (l.grid) return [{ il: new C.ImageryLayer(new C.GridImageryProvider({ tilingScheme: new C.GeographicTilingScheme(), cells: 2, color: C.Color.fromCssColorString('#9fb3c8').withAlpha(.5), glowColor: C.Color.TRANSPARENT, glowWidth: 0, backgroundColor: C.Color.TRANSPARENT })) }];   // the lat / lon grid
    if (l.aid === 'arcticks') return [];   // latitude ticks on the 7th arc: flat map only (drawn across the arc on the screen)
    if (l.aid === 'night') return [{ on: () => sunlight(true), off: () => sunlight(false) }];   // Day and night: Cesium's own sunlight at the slider's time
    if (OCEAN[l.tiles]) {   // the ocean on a day (NASA GIBS): the day from the slider or the rows' picker; days GIBS lacks draw nothing
      const o = OCEAN[l.tiles];
      return oceanUrls(l).map(url => { const p = new C.UrlTemplateImageryProvider({ url, maximumLevel: o.max, credit: new C.Credit(o.credit + '. ' + GIBS_ACK) });
        p.errorEvent.addEventListener(() => {});   // a 404 (no data that day) is expected: no console line per tile
        return { il: new C.ImageryLayer(p, { alpha: .85 }) }; });
    }
    if (l.tiles) {   // MODIS true colour (NASA GIBS), the day and satellite from the layer's picker
      const { d, s } = gibs(); if (modisDay(s) === 'none') return [];
      return [{ il: new C.ImageryLayer(new C.UrlTemplateImageryProvider({ url: gibsUrl(s, d), maximumLevel: 9, credit: new C.Credit('MODIS imagery: NASA GIBS') }), { alpha: .95 }) }];
    }
    const parts = [];
    if (l.image) { const m = await (await fetch(l.meta, FRESH)).json(), [[s, w], [n, e]] = m.bounds;
      parts.push({ il: new C.ImageryLayer(await C.SingleTileImageryProvider.fromUrl(l.image, { rectangle: C.Rectangle.fromDegrees(w, s, e, n) }), { alpha: .85 }) }); }
    for (const ds of await Promise.all([l.file, ...(l.with || [])].map(f => dsFor(f, l, lv)))) parts.push({ ds });
    return parts;
  }
  const on = new Map();   // file -> { key, parts }
  const keyFor = (l, lv) => l.aid === 'night' ? 'night/' + nightAt() : OCEAN[l.tiles] ? 'ocean/' + oceanDay() + oceanPick().p : l.tiles ? 'tiles/' + JSON.stringify(gibs()) + modisDay(gibs().s) : lv;
  const showParts = parts => { for (const x of parts) { if (x.il) scene.globe.imageryLayers.add(x.il); if (x.ds) x.ds.show = true; if (x.on) x.on(); } };
  const hideParts = parts => { for (const x of parts) { if (x.il) scene.globe.imageryLayers.remove(x.il, true); if (x.ds) x.ds.show = false; if (x.off) x.off(); } };
  // Day and night (Map aids, owner 2026-12-07): the globe lit by the sun at the time on the slider (all dates: 00:19 UTC,
  // 8 March 2014), shaded at every distance (Cesium fades the lighting out close up unless told otherwise)
  function sunlight(on) { const g = scene.globe; g.enableLighting = on;
    if (on) { widget.clock.shouldAnimate = false; widget.clock.currentTime = C.JulianDate.fromDate(new Date(nightAt())); g.lightingFadeOutDistance = 0; g.lightingFadeInDistance = 1; }
    else { g.lightingFadeOutDistance = 1e7; g.lightingFadeInDistance = 2e7; }
    scene.requestRender(); }
  let lvNow = null, loading = 0;
  function sync() {
    if (!opened) return;
    const lv = lvNow = LV(view().zoom), want = new Map();
    for (const [f, a] of active) want.set(f, keyFor(a.l, lv));
    for (const [f, o] of on) if (want.get(f) !== o.key) { if (o.parts) hideParts(o.parts); on.delete(f); }
    for (const [f, key] of want) if (!on.has(f)) {
      const l = active.get(f).l, o = { key, parts: null }; on.set(f, o); loading++;
      partsFor(l, lv).then(parts => { if (on.get(f) === o && opened) { o.parts = parts; showParts(parts); } else if (on.get(f) !== o) hideParts([]); })
        .catch(e => { console.error(e); if (on.get(f) === o) on.delete(f); })
        .finally(() => { loading--; kick(); });
    }
    kick();
  }
  // render-on-demand: keep rendering while geometry is still being built
  let kickT = null;
  function kick() { if (!scene) return; scene.requestRender(); clearInterval(kickT); let n = 0;
    kickT = setInterval(() => { scene.requestRender(); if (++n > 40 || (loading === 0 && widget.dataSourceDisplay.ready && n > 4)) clearInterval(kickT); }, 150); }

  // ---- view: the flat map's centre and zoom <-> the point looked at and the camera's distance from it
  const MPP0 = 156543.03392;   // Web Mercator metres per pixel at zoom 0 on the equator
  const fovy = () => camera.frustum.fovy || Math.PI / 3;
  const rangeFor = (lat, z) => MPP0 * Math.cos(lat * D2R) / 2 ** z * Math.max(200, host.clientHeight) / 2 / Math.tan(fovy() / 2);
  const zoomFor = (lat, range) => Math.log2(MPP0 * Math.cos(lat * D2R) * Math.max(200, host.clientHeight) / (2 * range * Math.tan(fovy() / 2)));
  function view() {
    const tgt = camera.pickEllipsoid(new C.Cartesian2(host.clientWidth / 2, host.clientHeight / 2));
    const carto = tgt ? C.Cartographic.fromCartesian(tgt) : camera.positionCartographic.clone(), range = tgt ? C.Cartesian3.distance(camera.positionWC, tgt) : carto.height;
    const lat = carto.latitude / D2R;
    // pitch and heading as seen from the point looked at (its east-north-up frame), as look() sets them
    let pitch = camera.pitch / D2R, heading = C.Math.zeroToTwoPi(camera.heading) / D2R;
    if (tgt) { const inv = C.Matrix4.inverseTransformation(C.Transforms.eastNorthUpToFixedFrame(tgt), new C.Matrix4()), d = C.Matrix4.multiplyByPointAsVector(inv, camera.directionWC, new C.Cartesian3());
      C.Cartesian3.normalize(d, d); pitch = Math.asin(Math.max(-1, Math.min(1, d.z))) / D2R; if (pitch > -89.5) heading = (Math.atan2(d.x, d.y) / D2R + 360) % 360; }
    return { center: L.latLng(lat, C.Math.negativePiToPi(carto.longitude) / D2R), zoom: zoomFor(lat, range), pitch, heading, range };
  }
  function look(lat, lng, zoom, pitch = -90, heading = 0, dur = 0) {
    const tgt = C.Cartesian3.fromDegrees(lng, lat, 0), hpr = new C.HeadingPitchRange(heading * D2R, Math.max(-90, Math.min(-10, pitch)) * D2R, rangeFor(lat, zoom));
    if (dur) camera.flyToBoundingSphere(new C.BoundingSphere(tgt, 0), { offset: hpr, duration: dur });
    else { camera.lookAt(tgt, hpr); camera.lookAtTransform(C.Matrix4.IDENTITY); }
    scene.requestRender();
  }
  const zoom = d => { const v = view(); look(v.center.lat, v.center.lng, v.zoom + d, v.pitch, v.heading, .45); };
  const flyTo = (ll, z) => { const v = view(); look(ll[0], ll[1], z, v.pitch, v.heading, .8); };
  // the same view the flat map would fit (its padding keeps the shapes clear of the panel)
  const fit = b => { const r = map._getBoundsCenterZoom(b, defaultPad()); look(r.center.lat, r.center.lng, r.zoom, -90, 0, .8); };
  // tilt: from straight down to 50° off vertical, looking at the same point (and back)
  const tilt = () => { const v = view(); look(v.center.lat, v.center.lng, v.zoom, v.pitch > -80 ? -90 : -40, v.pitch > -80 ? 0 : v.heading, .9); };
  const exag = (v = exagNow()) => { if (!scene) return; const was = scene.verticalExaggeration; scene.verticalExaggeration = v; scene.verticalExaggerationRelativeHeight = 0;
    if (was !== v) placeDots(deepDots); scene.requestRender(); };

  // ---- popups: our own card, with the flat map's popup HTML, pinned to the point clicked
  let anchor = null, anchorSurf = null;
  function place() {
    if (!anchor || pp.hidden) return;
    const w = C.SceneTransforms.worldToWindowCoordinates(scene, anchor);
    const vis = w && new C.EllipsoidalOccluder(C.Ellipsoid.WGS84, camera.positionWC).isPointVisible(anchorSurf);
    pp.style.visibility = vis ? '' : 'hidden'; if (!vis) return;
    const phone = matchMedia('(max-width: 720px)').matches, padL = !phone && !$('#panel').classList.contains('closed') && !document.documentElement.classList.contains('embed') ? 392 : 12;
    const bw = pp.offsetWidth, bh = pp.offsetHeight, padR = phone ? 70 : 66;   // clear of the map buttons
    const left = Math.max(phone ? 16 : padL, Math.min(innerWidth - padR - bw, w.x - bw / 2));
    const up = w.y - bh - 16 >= 12, top = up ? w.y - bh - 16 : Math.min(innerHeight - bh - 8, w.y + 16);
    pp.classList.toggle('up', up); pp.classList.toggle('down', !up);
    pp.style.left = left + 'px'; pp.style.top = top + 'px';
    const tip = pp.querySelector('.gpptip'), tx = w.x - left - 7; tip.hidden = tx < 10 || tx > bw - 24; tip.style.left = tx + 'px';
  }
  function openPopup(e, at) {
    const p = e._p;
    ppBody.innerHTML = e._event ? eventPopup(p, e._file) : popup(p, e._file);
    glossify(ppBody.querySelector('.pp'));
    anchor = at; const c = C.Cartographic.fromCartesian(at); anchorSurf = C.Cartesian3.fromRadians(c.longitude, c.latitude, 0);
    pp.hidden = false; ppBody.scrollTop = 0; place(); scene.requestRender();
    const img = ppBody.querySelector('.ph img'); if (img && !img.complete) img.addEventListener('load', place, { once: true });
    G.popupFor = e;
  }
  function closePopup() { pp.hidden = true; anchor = null; G.popupFor = null; }
  pp.querySelector('.gppx').onclick = closePopup;
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !pp.hidden && !$('#lb') && $('#gpop').hidden) closePopup(); });
  // where a dot is drawn (seabed dots sit at their depth times the exaggeration)
  const posOf = e => e.position && e.position.getValue(C.JulianDate.now());
  const winOf = e => { const p = posOf(e); return p && C.SceneTransforms.worldToWindowCoordinates(scene, p); };
  function click(pos) {
    // dots first (the nearest within NEAR px), as on the flat map; then lines and areas under the pointer
    const hits = scene.drillPick(pos, 24, NEAR * 2, NEAR * 2).map(x => x && x.id).filter(e => e && e._p);
    if (!hits.length) return closePopup();
    let best = null, bd = Infinity;
    for (const e of hits) if (e.point || e.billboard) { const w = winOf(e); if (w) { const d = Math.hypot(w.x - pos.x, w.y - pos.y); if (d < bd) { bd = d; best = e; } } }
    const e = best || hits[0];
    let at = best ? posOf(best) : e._seabed ? scene.globe.pick(camera.getPickRay(pos), scene) : camera.pickEllipsoid(pos);
    if (!at) at = camera.pickEllipsoid(pos);
    if (at) openPopup(e, at);
  }

  function create() {
    // a plain text credit for CesiumJS instead of its "Cesium ion" logo: this map uses no ion services
    C.CreditDisplay.cesiumCredit = new C.Credit('<a href="https://cesium.com/platform/cesiumjs/" target="_blank" rel="noopener">CesiumJS</a> (Apache 2.0)', true);
    widget = new C.CesiumWidget(host, { baseLayer: false, terrainProvider: new SeabedTerrain(), skyBox: false, requestRenderMode: true, maximumRenderTimeChange: Infinity,
      scene3DOnly: true, msaaSamples: matchMedia('(pointer: coarse)').matches ? 1 : 4, useBrowserRecommendedResolution: true,
      contextOptions: { webgl: { alpha: true } } });   // a transparent canvas, so the space behind it shows
    scene = widget.scene; camera = scene.camera;
    const g = scene.globe;
    g.baseColor = C.Color.fromCssColorString('#0b1b2e'); g.showGroundAtmosphere = false; g.depthTestAgainstTerrain = false; g.tileCacheSize = 300;
    // transparent around the Earth so the animated space (space.js) shows; a thin atmosphere glow at the Earth's edge
    scene.backgroundColor = C.Color.TRANSPARENT; scene.highDynamicRange = false;
    if (scene.skyAtmosphere) scene.skyAtmosphere.show = true;
    const sc = scene.screenSpaceCameraController; sc.minimumZoomDistance = 1500; sc.maximumZoomDistance = 3.5e7;
    exag();
    const handler = new C.ScreenSpaceEventHandler(scene.canvas);
    handler.setInputAction(ev => click(ev.position), C.ScreenSpaceEventType.LEFT_CLICK);
    let hoverT = 0;
    handler.setInputAction(ev => {
      const p = camera.pickEllipsoid(ev.endPosition);
      if (p) { const c = C.Cartographic.fromCartesian(p); $('#readout').textContent = `${fmt(c.latitude / D2R, 'N', 'S')} ${fmt(C.Math.negativePiToPi(c.longitude) / D2R, 'E', 'W')}`; }
      const now = performance.now(); if (now - hoverT < 90) return; hoverT = now;
      const h = scene.pick(ev.endPosition, NEAR, NEAR); host.classList.toggle('hot', !!(h && h.id && h.id._p));
    }, C.ScreenSpaceEventType.MOUSE_MOVE);
    scene.postRender.addEventListener(place);
    camera.moveStart.addEventListener(() => document.dispatchEvent(new Event('globemovestart')));
    camera.moveEnd.addEventListener(() => { if (!opened) return; if (LV(view().zoom) !== lvNow) sync(); document.dispatchEvent(new Event('globemove')); });
  }
  function open(v) {
    if (!widget) create();
    opened = true; widget.useDefaultRenderLoop = true; widget.resize();
    look(v.center.lat, v.center.lng, v.zoom, v.pitch ?? -90, v.heading ?? 0);
    base(); exag(); sync();
    document.dispatchEvent(new Event('globemove'));
  }
  function close() {
    const v = view(); opened = false; closePopup();
    widget.useDefaultRenderLoop = false; clearInterval(kickT);
    return { center: v.center, zoom: v.zoom };
  }
  // for the tests: entities drawn per layer file that is on, and terrain tiles loaded
  const stats = () => { const out = {}; for (const [f, o] of on) out[f] = o.parts ? o.parts.reduce((n, x) => n + (x.ds ? x.ds.entities.values.length : 0) + (x.il ? 1 : 0), 0) : -1;
    return { layers: out, loading, ready: loading === 0 && !!widget && widget.dataSourceDisplay.ready, terrainTiles: widget ? widget.scene.globe.terrainProvider.tiles : 0, exaggeration: scene ? scene.verticalExaggeration : null }; };
  return { open, close, sync, base, exag, view, zoom, flyTo, fit, tilt, stats, look, winOf, click, closePopup, get widget() { return widget; }, popupFor: null };
})();
