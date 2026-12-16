const fs = require('node:fs');
const { AcStudioArchive } = require('../../assets/js/creative-studio/archive');
const root = process.argv[2];
const archive = new AcStudioArchive();
const results = [];
for (const seconds of [60, 180, 300, 600]) {
  const file = `${root}/solar-stress-${seconds}s.acstudio`;
  const project = archive.unpackage(fs.readFileSync(file)).project;
  const end = Math.max(...project.shots.map(shot => shot.startFrame + shot.durationFrames));
  const expected = seconds * project.fps;
  const gaps = project.shots.slice(1).map((shot, index) => shot.startFrame - (project.shots[index].startFrame + project.shots[index].durationFrames));
  results.push({ seconds, fps: project.fps, totalFrames: project.totalFrames, expectedFrames: expected, shotCount: project.shots.length, lastShotEnd: end, gaps, consistent: project.totalFrames === expected && end === expected && gaps.every(value => value === 0) });
}
console.log(JSON.stringify({ results }, null, 2));
