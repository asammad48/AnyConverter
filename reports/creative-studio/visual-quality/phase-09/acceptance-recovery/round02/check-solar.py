"""Check the published chart values and visible bar proportions against a pinned CSV."""
import csv
import hashlib
import json
from pathlib import Path
import sys
import zipfile

from PIL import Image

root, csv_path = map(Path, sys.argv[1:])
source = json.loads((root / 'assets/ember-world-solar-2021-2025.json').read_text())
values = [float(row['valueTWh']) for row in source['rows']]
years = [row['year'] for row in source['rows']]
digest = hashlib.sha256(csv_path.read_bytes()).hexdigest()
assert digest == source['sourceSha256']
with csv_path.open(encoding='latin-1', newline='') as csv_file:
    world = {int(row['Year']): row['Value'] for row in csv.DictReader(csv_file)
             if row['Area'] == 'World' and row['Variable'] == 'Solar' and row['Unit'] == 'TWh'}
assert [world[year] for year in years] == [row['valueTWh'] for row in source['rows']]

def charts(value):
    if isinstance(value, list):
        for item in value:
            yield from charts(item)
    elif isinstance(value, dict):
        if {'series', 'range', 'source', 'categories'} <= value.keys():
            yield value
        for item in value.values():
            yield from charts(item)

archives = {}
for path in sorted((root / 'editable-projects/phase-08').glob('solar-*.acstudio')):
    with zipfile.ZipFile(path) as archive:
        chart, = charts(json.loads(archive.read('project.json')))
    assert chart['categories'] == years
    assert chart['series'][0]['values'] == values
    assert chart['range'] == {'min': 0, 'max': 3000}
    assert chart['source']['url'] == source['url']
    assert chart['source']['label'] == source['label']
    assert 'CC BY 4.0' in chart['source']['license']
    assert chart['source']['retrievalDate'] == source['retrieved']
    archives[path.name] = {'range': chart['range'], 'source': chart['source']}
assert len(archives) == 4

renders = {}
for path in sorted((root / 'decoded-frames/phase-08').glob('solar-*-f1499.png')):
    image = Image.open(path).convert('RGB')
    lengths = []
    for x in range(image.width):
        run = longest = 0
        for y in range(image.height):
            red, green, blue = image.getpixel((x, y))
            run = run + 1 if red > 175 and green > 155 and green - blue > 40 else 0
            longest = max(run, longest)
        lengths.append(longest)
    spans = []
    start = None
    for x, length in enumerate([*lengths, 0]):
        if length >= 20 and start is None:
            start = x
        if length < 20 and start is not None:
            if x - start >= 5:
                spans.append(max(lengths[start:x]))
            start = None
    assert len(spans) == 5
    predicted = [spans[-1] * value / values[-1] for value in values]
    max_error_px = max(abs(found - expected) for found, expected in zip(spans, predicted))
    assert max_error_px <= 2, (path.name, spans, predicted)
    renders[path.name] = {'barHeightsPx': spans, 'maxProportionalResidualPx': max_error_px}
assert len(renders) == 3
print(json.dumps({'sourceSha256': digest, 'years': years, 'valuesTWh': values,
                  'archives': archives, 'publishedFinalFrames': renders}, indent=2))
