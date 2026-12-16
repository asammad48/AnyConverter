const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const root = process.argv[2];
const files = [
  ...fs.readdirSync(path.join(root, 'stress-results')).filter(name => name.endsWith('.webm')).map(name => path.join(root, 'stress-results', name)),
  ...fs.readdirSync(path.join(root, 'stress-repeat')).filter(name => name.endsWith('.webm')).map(name => path.join(root, 'stress-repeat', name))
];
const results = files.map(file => {
  const probe = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-count_frames', '-show_entries', 'stream=nb_read_frames,width,height,r_frame_rate', '-of', 'json', file], { encoding: 'utf8' });
  const stream = JSON.parse(probe).streams[0];
  return { file, width: stream.width, height: stream.height, frameRate: stream.r_frame_rate, decodedFrames: Number(stream.nb_read_frames), expectedFrames: Number(file.match(/stress-(\d+)s/)?.[1]) * 30 };
});
console.log(JSON.stringify({ results, allExpected: results.every(item => item.decodedFrames === item.expectedFrames) }, null, 2));
