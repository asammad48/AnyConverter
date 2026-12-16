const assert = require('node:assert/strict');
const registry = require('../../assets/js/creative-studio/visual/shot-registry');

assert.equal(Object.keys(registry.directions).length, 6);
for (const [direction, profile] of Object.entries(registry.directions)) {
  assert.equal(profile.names.length, 3);
  for (const aspect of ['16:9', '9:16', '1:1']) {
    for (const { id: intent } of registry.entries) {
      const input = registry.create({ intent, direction, aspect });
      const restored = JSON.parse(JSON.stringify(input));
      assert.deepEqual(registry.read(restored), input);
      assert.deepEqual(input.children.map(node => node.id), registry.layout(intent, aspect).map(node => node.id));
    }
    const media = registry.layout('product', aspect).find(node => node.id === 'visual');
    const [x,y,width,height] = registry.directionBox(media, 'product', aspect, profile);
    assert(x >= 0 && y >= 0 && width > 0 && height > 0 && x + width <= 100 && y + height <= 85);
  }
}

const media = 'sha256:' + 'a'.repeat(64);
const product = registry.create({ intent:'product', content:{title:'Choose WebP or JPEG'}, assets:{visual:media} });
assert.equal(registry.formatMismatch(product), false);
product.observedFormat = 'PNG';
assert.equal(registry.formatMismatch(product), true);
product.children.find(node => node.id === 'title').value = 'Select PNG and check the size';
assert.equal(registry.formatMismatch(product), false);
assert.equal(registry.read({...product, observedFormat:'unknown'}), null);
assert.equal(registry.read({...product, direction:'unknown'}), null);
assert.equal(Object.hasOwn(registry.create({ intent:'product' }), 'direction'), false);
console.log('Six directions, all shot patterns and aspects, archive defaults, and visible-format validation passed.');
