(function (root) {
  'use strict';

  function encodeMonoWav(length,sampleAt) {
    const bytes = new Uint8Array(44+length*2);
    const view = new DataView(bytes.buffer);
    for (const [offset,value] of [[0,'RIFF'],[8,'WAVEfmt '],[36,'data']]) {
      for (let i=0;i<value.length;i++) bytes[offset+i] = value.charCodeAt(i);
    }
    view.setUint32(4,bytes.length-8,true);
    view.setUint32(16,16,true);
    view.setUint16(20,1,true);
    view.setUint16(22,1,true);
    view.setUint32(24,48000,true);
    view.setUint32(28,96000,true);
    view.setUint16(32,2,true);
    view.setUint16(34,16,true);
    view.setUint32(40,length*2,true);
    for (let i=0;i<length;i++) {
      view.setInt16(44+i*2,Math.round(Math.min(1,Math.max(-1,sampleAt(i)))*32767),true);
    }
    return bytes;
  }

  root.StudioPcmAudio = {encodeMonoWav};
})(globalThis);
