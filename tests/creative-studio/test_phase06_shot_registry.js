const assert = require('node:assert/strict');
const registry = require('../../assets/js/creative-studio/visual/shot-registry');
const schema = require('../../assets/js/creative-studio/visual/shot-params.schema.json');

const aspects = schema.properties.aspect.enum;
const intents = registry.entries.map(entry => entry.id);
assert.deepEqual(intents, schema.properties.intent.enum);
assert.equal(new Set(intents).size, 22);

for (const entry of registry.entries) {
  const ids = registry.create({ intent: entry.id }).children.map(node => node.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.includes(entry.focalNode));
  for (const aspect of aspects) {
    const data = registry.create({ intent: entry.id, aspect, content: { title: 'Ærø España '.repeat(30) } });
    assert.deepEqual(data.children.map(child => child.id), ids, entry.id + ' ' + aspect);
    assert.deepEqual(registry.read(JSON.parse(JSON.stringify(data))), data);
    for (const child of data.children) {
      const [, y, width, height] = child.box;
      if (child.id !== 'caption' && child.type === 'text') assert.ok(y + height <= 85);
      assert.ok(width > 0 && height > 0);
      if (child.type === 'media') {
        assert.equal(child.assetId, null);
        assert.ok(entry.assetSlots.some(slot => slot.id === child.id && slot.fallback === child.glyph));
      }
    }
  }
}

const statistic = registry.create({
  intent: 'statistic', content: { value: '24', unit: 'records', source: 'Example', caption: '' }
});
assert.equal(statistic.children.find(child => child.id === 'caption').value, '');
assert.equal(statistic.children.find(child => child.id === 'value').value, '24');
assert.equal(registry.read({ ...statistic, version: 2 }), null);
assert.equal(registry.read({ ...statistic, children: statistic.children.slice(1) }), null);
const feature = registry.create({ intent: 'feature', assets: { visual: 'sha256:' + 'a'.repeat(64) } });
const visual = feature.children.find(child => child.id === 'visual');
assert.ok(registry.read(feature));
visual.assetId = 'https://example.com/asset.png';
assert.equal(registry.read(feature), null);
for (const options of [
  { intent: 'unknown' }, { intent: 'hero', durationFrames: 0 },
  { intent: 'hero', aspect: '16:10' }, { intent: 'hero', palette: { ink: 'invalid' } },
  { intent: 'hero', content: { title: { invalid: true } } },
  { intent: 'feature', assets: { visual: 'invalid' } }
]) assert.throws(() => registry.create(options), TypeError);

console.log('22 registered shot patterns validated across three aspects, including stable layer IDs, copy limits, fallback slots and archive version checks.');
