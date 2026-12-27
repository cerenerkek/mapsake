// Android haritasının içindeki küçük web sayfası: MapLibre haritayı çizer, OpenFreeMap harita verisini sağlar.
// İkisi de ücretsizdir, anahtar istemez. Kaynak yazısı ("© OpenStreetMap") görünür kalmalıdır.
// Sürüm sabit; integrity, dosya değiştirilmişse çalıştırılmamasını sağlar.

const LIB = 'https://unpkg.com/maplibre-gl@5.24.2/dist/maplibre-gl';
const STYLE = 'https://tiles.openfreemap.org/styles/liberty';

type Box = { west: number; south: number; east: number; north: number };
export type PageOptions = { box: Box; interactive: boolean; color: string };

export function webMapPage(options: PageOptions) {
  return `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<link rel="stylesheet" crossorigin="anonymous" href="${LIB}.css"
  integrity="sha384-uTttxo/aOKbdE5RlD/SPzSDoDmNvGlUYPjONi2MN/b7c9HPSvW07OIuyP7uL6jxK">
<style>
  html, body, #map { margin: 0; height: 100%; background: #EFEAE2; -webkit-tap-highlight-color: transparent; }
  .photo { display: flex; flex-direction: column; align-items: center; }
  .frame { width: 46px; height: 46px; border: 3px solid #fff; border-radius: 50%; overflow: hidden;
    background: #FBE3DC; box-shadow: 0 1px 4px rgba(0,0,0,.3); display: flex; align-items: center; justify-content: center; }
  .frame img { width: 100%; height: 100%; object-fit: cover; }
  .tail { border: 7px solid transparent; border-top: 9px solid #fff; border-bottom: 0; margin-top: -1px; }
  .badge { position: absolute; top: -6px; right: -8px; min-width: 14px; padding: 0 5px; border: 2px solid #fff;
    border-radius: 12px; background: ${options.color}; color: #fff; font: 700 12px/20px sans-serif; text-align: center; }
  .number { width: 24px; height: 24px; border: 3px solid #fff; border-radius: 50%; background: ${options.color};
    color: #fff; font: 700 12px/24px sans-serif; text-align: center; }
</style>
</head>
<body>
<div id="map"></div>
<script crossorigin="anonymous" src="${LIB}.js"
  integrity="sha384-X6kbdejl82fAIaiA17OIV7LfhWyT6rQvwuUjE6h1+vcrMM+DMjVkzy6lgHDrNksF"></script>
<script>
const send = (type, data) => window.ReactNativeWebView.postMessage(JSON.stringify({ type, ...data }));
const markers = new Map();
let map = null, line = [];

function element(m) {
  const el = document.createElement('div');
  if (m.look.kind === 'number') {
    el.className = 'number';
    el.textContent = m.look.number;
    return el;
  }
  el.className = 'photo';
  const frame = document.createElement('div');
  frame.className = 'frame';
  if (m.look.uri) {
    const img = document.createElement('img');
    img.onerror = () => img.remove(); // açılamayan fotoğraf yerine kırık resim simgesi çıkmasın
    img.src = m.look.uri;
    frame.append(img);
  } else if (m.look.uri === null) {
    frame.textContent = '🔒';
  }
  const tail = document.createElement('div');
  tail.className = 'tail';
  el.append(frame, tail);
  if (m.look.count) {
    const badge = document.createElement('div');
    badge.className = 'badge';
    badge.textContent = m.look.count > 99 ? '99+' : m.look.count;
    el.append(badge);
  }
  return el;
}

function drawLine() {
  if (!map || !map.isStyleLoaded()) return;
  const data = { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: line } };
  const source = map.getSource('route');
  if (source) return source.setData(data);
  if (line.length < 2) return;
  map.addSource('route', { type: 'geojson', data });
  map.addLayer({ id: 'route', type: 'line', source: 'route',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '${options.color}', 'line-width': 4 } });
}

// Uygulamadan gelen komutlar
const commands = {
  markers({ list }) {
    const wanted = new Set(list.map((m) => m.id));
    for (const [id, old] of markers) if (!wanted.has(id)) { old.marker.remove(); markers.delete(id); }
    for (const m of list) {
      const look = JSON.stringify([m.look, m.draggable]);
      const old = markers.get(m.id);
      if (old && old.look === look) { old.marker.setLngLat([m.longitude, m.latitude]); continue; }
      if (old) old.marker.remove();
      const marker = new maplibregl.Marker(m.look.kind === 'pin'
        ? { color: '${options.color}', draggable: m.draggable }
        : { element: element(m), anchor: m.look.kind === 'number' ? 'center' : 'bottom', draggable: m.draggable });
      marker.setLngLat([m.longitude, m.latitude]).addTo(map);
      marker.getElement().addEventListener('click', (e) => { e.stopPropagation(); send('markerPress', { id: m.id }); });
      marker.on('dragend', () => { const p = marker.getLngLat(); send('dragEnd', { id: m.id, latitude: p.lat, longitude: p.lng }); });
      markers.set(m.id, { marker, look });
    }
  },
  line({ points }) { line = points; drawLine(); },
  fit({ box, padding, duration }) {
    map.fitBounds([[box.west, box.south], [box.east, box.north]], { padding, duration, maxZoom: 17 });
  },
  snapshot() {
    const take = () => {
      try { send('snapshot', { image: map.getCanvas().toDataURL('image/jpeg', 0.9) }); }
      catch (error) { send('snapshot', { error: String(error) }); }
    };
    if (map.loaded()) take(); else map.once('idle', take);
  },
};
window.run = (command) => { if (map) commands[command.type](command); };

function start() {
  if (!window.maplibregl) return send('failed', { reason: 'kütüphane yüklenemedi' });
  try {
    const b = ${JSON.stringify(options.box)};
    map = new maplibregl.Map({
      container: 'map', style: '${STYLE}', interactive: ${options.interactive},
      bounds: [[b.west, b.south], [b.east, b.north]],
      attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false,
      canvasContextAttributes: { preserveDrawingBuffer: true }, // paylaşım kartı için haritanın resmi alınabilsin
    });
  } catch (error) { return send('failed', { reason: String(error) }); }
  map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left');
  map.touchZoomRotate.disableRotation();
  let styled = false;
  map.on('style.load', () => { styled = true; send('styled'); });
  map.on('styledata', drawLine);
  map.on('idle', drawLine);
  map.once('idle', () => send('loaded'));
  map.on('error', (e) => { if (!styled) send('failed', { reason: String(e.error && e.error.message) }); });
  map.on('click', (e) => send('press', { latitude: e.lngLat.lat, longitude: e.lngLat.lng }));
  const region = () => {
    const box = map.getBounds(), c = map.getCenter();
    send('region', { region: { latitude: c.lat, longitude: c.lng,
      latitudeDelta: box.getNorth() - box.getSouth(), longitudeDelta: box.getEast() - box.getWest() } });
  };
  map.on('moveend', region);
  send('ready');
  region();
}
start();
</script>
</body>
</html>`;
}
