// Extracts the Oman outline from Natural Earth (world-atlas 10m) and writes a projected SVG path.
import fs from 'node:fs';
import { feature } from 'topojson-client';
const topo = JSON.parse(fs.readFileSync(new URL('../node_modules/world-atlas/countries-10m.json', import.meta.url)));
const fc = feature(topo, topo.objects.countries);
const oman = fc.features.find((f) => f.properties.name === 'Oman');
const neighbours = ['United Arab Emirates', 'Saudi Arabia', 'Yemen'].map((n) => fc.features.find((f) => f.properties.name === n));
// Equirectangular projection with cos(lat0) scaling, lat0 = 21°N. Bounding box of view: lon 51.5–60.2, lat 16.4–26.6
const lon0 = 51.5, lon1 = 60.2, lat0 = 16.4, lat1 = 26.6, k = Math.cos((21 * Math.PI) / 180);
const W = 600; const H = Math.round(W * (lat1 - lat0) / ((lon1 - lon0) * k));
const px = (lon) => ((lon - lon0) * k) / ((lon1 - lon0) * k) * W;
const py = (lat) => (lat1 - lat) / (lat1 - lat0) * H;
function pathOf(geom) {
  const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
  return polys.map((poly) => poly.map((ring) => 'M' + ring.map(([x, y]) => `${px(x).toFixed(1)},${py(y).toFixed(1)}`).join('L') + 'Z').join('')).join('');
}
const out = { width: W, height: H, bbox: { lon0, lon1, lat0, lat1, k }, oman: pathOf(oman.geometry), neighbours: neighbours.map((n) => ({ name: n.properties.name, d: pathOf(n.geometry) })), source: 'Natural Earth 1:10m admin-0 countries via world-atlas@2 (public domain)' };
fs.writeFileSync(new URL('../src/data/oman-map.json', import.meta.url), JSON.stringify(out));
console.log('written', W, H, out.oman.length);
