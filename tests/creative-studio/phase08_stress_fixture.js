const fs = require('node:fs/promises');
const path = require('node:path');
const { AcStudioArchive } = require('../../assets/js/creative-studio/archive');

const source = process.argv[2];
const output = process.argv[3];
if (!source || !output) throw new Error('usage: node phase08_stress_fixture.js SOURCE OUTPUT_DIR');

(async () => {
  await fs.mkdir(output, { recursive: true });
  const archive = new AcStudioArchive();
  const unpacked = archive.unpackage(await fs.readFile(source));
  for (const seconds of [60, 180, 300, 600]) {
    const repeats = seconds / 50;
    const project = JSON.parse(JSON.stringify(unpacked.project));
    const baseShots = project.shots;
    const baseDuration = project.totalFrames;
    const shots = [];
    for (let copy = 0; copy < repeats; copy++) {
      const offset = copy * baseDuration;
      for (const original of baseShots) {
        const shot = JSON.parse(JSON.stringify(original));
        shot.id = `${original.id}-stress-${copy + 1}`;
        shot.startFrame = original.startFrame + offset;
        shots.push(shot);
      }
    }
    project.shots = shots;
    project.totalFrames = baseDuration * repeats;
    project.durationSeconds = seconds;
    project.transitions = [];
    for (let i = 1; i < shots.length; i++) {
      project.transitions.push({ from: shots[i - 1].id, to: shots[i].id, type: 'fade', overlap: 6, duration: 6, pre: 0, post: 0 });
    }
    project.audioClips = (project.audioClips || []).map(clip => ({ ...clip, durationSamples: seconds * 48000 }));
    const buffer = archive.package(project, unpacked.assets);
    await fs.writeFile(path.join(output, `solar-stress-${seconds}s.acstudio`), buffer);
    await fs.writeFile(path.join(output, `solar-stress-${seconds}s.json`), JSON.stringify({ seconds, repeats, totalFrames: project.totalFrames, shots: shots.length, transitions: project.transitions.length, audioClips: project.audioClips.length }, null, 2) + '\n');
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
