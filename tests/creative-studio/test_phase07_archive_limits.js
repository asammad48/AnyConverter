const assert = require('node:assert/strict');
const { AcStudioArchive } = require('../../assets/js/creative-studio/archive');
const archive = new AcStudioArchive({maxFileSize:4096});
const document = { projectId:'local', revisionId:'first', assets:[] };
const zip = archive.package(document, {}, { credits:'Example credits' });
assert.deepEqual(archive.unpackage(zip).project, document);
assert.throws(() => archive.unpackage(archive._createZip([
  {name:'../wrong', data:Buffer.from('{}')}
])), /[Tt]raversal/);
assert.throws(() => archive.unpackage(archive._createZip([
  {name:'manifest.json', data:Buffer.from('{}')},
  {name:'MANIFEST.JSON', data:Buffer.from('{}')}
])), /[Dd]uplicate/);
const oversized = Buffer.from(zip);
oversized.writeUInt32LE(5000,22);
assert.throws(() => archive.unpackage(oversized), /decompression limits/);
const corrupted = Buffer.from(zip);
const headerSize = 30 + corrupted.readUInt16LE(26) + corrupted.readUInt16LE(28);
corrupted[headerSize] ^= 1;
assert.throws(() => archive.unpackage(corrupted), /checksum failure/);
console.log('Credits round trip and four archive rejection cases passed.');
