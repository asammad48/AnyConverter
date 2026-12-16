'use strict';
/**
 * Builds assets/js/creative-studio/toon/geo.js from Natural Earth 110m countries and populated places
 * (public domain, https://www.naturalearthdata.com/about/terms-of-use/). Dev-time only:
 *   node scripts/build-geo.js <countries.geojson> <places.geojson>
 */
const fs = require('node:fs');
const path = require('node:path');
const [countriesFile, placesFile] = process.argv.slice(2);
const round = v => Math.round(v * 20) / 20;
const countries = JSON.parse(fs.readFileSync(countriesFile, 'utf8')).features.map(f => {
  const g = f.geometry, polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  const rings = polys.map(p => p[0].map(([x, y]) => [round(x), round(y)]));
  return { name: f.properties.NAME, iso: f.properties.ISO_A3, continent: f.properties.CONTINENT, rings };
}).filter(c => c.rings.length);
const places = JSON.parse(fs.readFileSync(placesFile, 'utf8')).features.map(f => ({
  name: f.properties.name, country: f.properties.adm0name, lon: round(f.geometry.coordinates[0]), lat: round(f.geometry.coordinates[1]), pop: f.properties.pop_max
})).sort((a, b) => b.pop - a.pop);
const out = {
  schema: 1, source: 'Natural Earth 110m admin-0 countries and populated places', licence: 'public domain, commercial use allowed',
  note: 'Coarse 110m data: good for a world or continent view, not for borders of small countries or disputed areas.',
  countries, places
};
fs.writeFileSync(path.join(__dirname, '..', 'assets', 'js', 'creative-studio', 'toon', 'geo.js'),
  `/* Natural Earth 110m (public domain), built by scripts/build-geo.js. */\n(function (root) { root.StudioToonGeo = ${JSON.stringify(out)};\n  if (typeof module !== 'undefined' && module.exports) module.exports = root.StudioToonGeo; })(globalThis);\n`);
console.log(`${countries.length} countries, ${places.length} places`);
