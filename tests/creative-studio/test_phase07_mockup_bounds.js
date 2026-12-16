const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const window = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,
  '../../assets/js/creative-studio/visual/mockups.js'), 'utf8'), { window });

const epsilon = 1e-9;
for (const [width, height] of [[1280, 720], [720, 1280], [960, 960], [1600, 100], [100, 1600], [176, 100]]) {
  const box = { x: 24, y: 38, width, height };
  const rectangles = [];
  const ctx = {
    beginPath() {},
    roundRect(x, y, width, height) { rectangles.push({ x, y, width, height }); },
    fill() {}
  };
  const screen = window.StudioMockups.draw(ctx, box, 'laptop', '#202b34');
  assert.equal(rectangles.length, 3);
  for (const [index, rect] of [...rectangles, screen].entries()) {
    const location = `${width} × ${height}, rectangle ${index}`;
    assert(rect.width > 0 && rect.height > 0, location);
    assert(rect.x >= box.x - epsilon && rect.y >= box.y - epsilon, location);
    assert(rect.x + rect.width <= box.x + width + epsilon, location);
    assert(rect.y + rect.height <= box.y + height + epsilon, location);
  }
  assert(Math.abs(screen.width / screen.height - 1.6) < epsilon);
}
console.log('Laptop lid, deck, notch and screen fit all six media boxes.');
