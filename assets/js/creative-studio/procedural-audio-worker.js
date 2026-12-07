'use strict';

importScripts('/assets/js/creative-studio/audio-pcm.js?v=20261207');

const sampleRate = 48000;
const tau = 2*Math.PI;

function synthesize(effect,seed) {
  const durations = {chirp:.22,pop:.14,chime:.85,noise:.45,rumble:2};
  if (!Object.hasOwn(durations,effect) || !Number.isInteger(seed) || seed<1 || seed>0xffffffff) {
    throw new Error('Invalid effect or seed.');
  }
  let state = seed >>> 0;
  const random = ()=>{
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0)/0xffffffff*2-1;
  };
  const tone = 1+random()*.06;
  let filtered = 0;
  const duration = durations[effect];
  const length = Math.round(duration*sampleRate);
  return self.StudioPcmAudio.encodeMonoWav(length,index=>{
    const t = index/sampleRate;
    const progress = index/(length-1);
    const envelope = Math.min(1,index/240,(length-1-index)/480);
    let sample;
    switch (effect) {
      case 'chirp':
        sample = Math.sin(tau*tone*(520*t+2300*t*t))*Math.sin(Math.PI*progress)*.62;
        break;
      case 'pop':
        sample = (Math.sin(tau*tone*(190*t-350*t*t))*.82+random()*.18)*Math.exp(-t*32)*.75;
        break;
      case 'chime':
        sample = (Math.sin(tau*660*t*tone)*.59+Math.sin(tau*990*t*tone)*.27+
          Math.sin(tau*1320*t*tone)*.14)*Math.exp(-t*5)*.68;
        break;
      case 'noise': {
        const raw = random();
        filtered += .08*(raw-filtered);
        sample = (raw-filtered)*Math.sin(Math.PI*progress)*.46;
        break;
      }
      case 'rumble':
        filtered += .015*(random()-filtered);
        sample = (Math.sin(tau*46*t*tone)*.44+Math.sin(tau*61*t*tone)*.25+filtered*.8)*
          Math.sin(Math.PI*progress)**2*.51;
        break;
    }
    return envelope*sample;
  });
}

self.addEventListener('message',event=>{
  try {
    const {effect,seed} = event.data;
    const bytes = synthesize(effect,seed);
    self.postMessage({bytes},[bytes.buffer]);
  } catch {
    self.postMessage({error:true});
  }
});
