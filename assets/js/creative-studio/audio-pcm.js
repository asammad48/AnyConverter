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

  function parseWavAny(bytes) {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength < 44 || bytes.byteLength > 24 * 1024 * 1024) {
      throw new Error('INVALID_AUDIO_WAV');
    }
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const word = (offset, tag) => offset + 4 <= view.byteLength &&
      [...tag].every((ch, idx) => view.getUint8(offset + idx) === ch.charCodeAt(0));
    const u16 = offset => view.getUint16(offset, true);
    const u32 = offset => view.getUint32(offset, true);
    if (!word(0, 'RIFF') || !word(8, 'WAVE') || u32(4) + 8 > view.byteLength) {
      throw new Error('INVALID_AUDIO_WAV');
    }
    let format, dataStart, dataLength;
    for (let offset = 12; offset + 8 <= view.byteLength;) {
      const size = u32(offset + 4);
      const data = offset + 8;
      if (size > view.byteLength - data) break;
      if (word(offset, 'fmt ') && size >= 16) {
        format = {
          audioFormat: u16(data),
          channels: u16(data + 2),
          sampleRate: u32(data + 4),
          blockAlign: u16(data + 12),
          bitsPerSample: u16(data + 14)
        };
      }
      if (word(offset, 'data')) {
        dataStart = data;
        dataLength = size;
      }
      offset = data + size + (size % 2);
    }
    if (!format || !dataStart || !dataLength ||
        ![1, 3].includes(format.audioFormat) ||
        format.channels < 1 || format.channels > 2 ||
        format.sampleRate < 8000 || format.sampleRate > 192000 ||
        ![8, 16, 24, 32].includes(format.bitsPerSample)) {
      throw new Error('INVALID_AUDIO_WAV');
    }
    const bytesPerSample = format.bitsPerSample / 8;
    const frameStride = bytesPerSample * format.channels;
    const frameCount = Math.floor(dataLength / frameStride);
    const mono = new Float32Array(frameCount);
    for (let i = 0; i < frameCount; i++) {
      let sum = 0;
      for (let ch = 0; ch < format.channels; ch++) {
        const pos = dataStart + i * frameStride + ch * bytesPerSample;
        let sample = 0;
        if (format.audioFormat === 3 && format.bitsPerSample === 32) {
          sample = view.getFloat32(pos, true);
        } else if (format.bitsPerSample === 8) {
          sample = (view.getUint8(pos) - 128) / 128;
        } else if (format.bitsPerSample === 16) {
          sample = view.getInt16(pos, true) / 32768;
        } else if (format.bitsPerSample === 24) {
          let val = view.getUint8(pos) | (view.getUint8(pos + 1) << 8) | (view.getUint8(pos + 2) << 16);
          if (val & 0x800000) val |= ~0xffffff;
          sample = val / 8388608;
        } else if (format.bitsPerSample === 32) {
          sample = view.getInt32(pos, true) / 2147483648;
        }
        sum += Number.isFinite(sample) ? sample : 0;
      }
      mono[i] = Math.max(-1, Math.min(1, sum / format.channels));
    }
    return { sampleRate: format.sampleRate, channels: format.channels, bitsPerSample: format.bitsPerSample, audioFormat: format.audioFormat, mono };
  }

  function normalizeWavTo48kMono(bytes) {
    const parsed = parseWavAny(bytes);
    if (parsed.audioFormat === 1 && parsed.channels === 1 && parsed.sampleRate === 48000 && parsed.bitsPerSample === 16 && bytes.byteLength <= 5764096) {
      return bytes;
    }
    const targetRate = 48000;
    const outLength = Math.max(1, Math.min(2880000, Math.round(parsed.mono.length * targetRate / parsed.sampleRate)));
    const ratio = parsed.sampleRate / targetRate;
    return encodeMonoWav(outLength, i => {
      const srcPos = i * ratio;
      const idx = Math.floor(srcPos);
      const frac = srcPos - idx;
      const a = parsed.mono[Math.min(parsed.mono.length - 1, idx)];
      const b = parsed.mono[Math.min(parsed.mono.length - 1, idx + 1)];
      return a + (b - a) * frac;
    });
  }

  function detectSpeechWordOnsets(wavBytes, wordList, trimSample = 0, durationSamples = null, clipStartSample = 0, shotStartFrame = 0, shotDurationFrames = 150) {
    const { mono, sampleRate } = parseWavAny(wavBytes);
    const start = Math.max(0, Math.min(mono.length, Math.round(trimSample)));
    const len = Math.max(1, Math.min(mono.length - start, durationSamples ?? (mono.length - start)));
    const win = Math.max(1, Math.round(sampleRate * 0.01)); // 10 ms windows
    const frameEnergies = [];
    let maxRms = 0;
    for (let offset = 0; offset < len; offset += win) {
      const end = Math.min(len, offset + win);
      let sq = 0;
      for (let i = offset; i < end; i++) {
        const s = mono[start + i];
        sq += s * s;
      }
      const rms = Math.sqrt(sq / Math.max(1, end - offset));
      frameEnergies.push(rms);
      if (rms > maxRms) maxRms = rms;
    }
    const threshold = Math.max(0.015, maxRms * 0.14);
    const voicedIndices = [];
    for (let i = 0; i < frameEnergies.length; i++) {
      if (frameEnergies[i] >= threshold) voicedIndices.push(i);
    }
    const activeIndices = voicedIndices.length >= wordList.length ? voicedIndices : frameEnergies.map((_, i) => i);
    const spans = [];
    const visemeCues = [];
    const visemeNames = ['closed', 'open', 'wide', 'round'];
    for (let w = 0; w < wordList.length; w++) {
      const fromBucket = Math.floor(w * activeIndices.length / wordList.length);
      const toBucket = Math.max(fromBucket, Math.floor((w + 1) * activeIndices.length / wordList.length) - 1);
      const sWin = activeIndices[fromBucket];
      const eWin = activeIndices[toBucket] + 1;
      const absStartSample = clipStartSample + sWin * win;
      const absEndSample = clipStartSample + Math.min(len, eWin * win);
      const startFrame = Math.max(0, Math.min(shotDurationFrames - 1, Math.round(absStartSample / 1600) - shotStartFrame));
      const endFrame = Math.max(startFrame + 1, Math.min(shotDurationFrames, Math.round(absEndSample / 1600) - shotStartFrame));
      spans.push({ word: wordList[w], startFrame, endFrame });
      const peakEnergy = frameEnergies.slice(sWin, eWin).reduce((m, v) => Math.max(m, v), 0);
      const viseme = peakEnergy < threshold ? 'closed' : visemeNames[1 + ((w + Math.round(peakEnergy * 10)) % 3)];
      visemeCues.push({ startFrame, endFrame, viseme, energy: +peakEnergy.toFixed(4) });
    }
    return {
      method: voicedIndices.length >= wordList.length ? 'audio-energy-onset' : 'audio-fallback-span',
      voicedRatio: frameEnergies.length ? +(voicedIndices.length / frameEnergies.length).toFixed(3) : 0,
      spans,
      visemeCues
    };
  }

  function synthesizeLocalSpeechWav(text, options = {}) {
    const sampleRate = 48000;
    const words = String(text || '').trim().split(/\s+/).filter(Boolean).slice(0, 60);
    const voice = options.voice || 'af_heart';
    const baseFreq = voice === 'bf_emma' ? 198 : voice === 'af_bella' ? 218 : 182;
    const wordDurations = words.map(w => Math.max(0.22, Math.min(0.75, 0.14 + w.length * 0.048)));
    const pauseSec = 0.07;
    const totalSec = Math.max(0.6, wordDurations.reduce((a, b) => a + b + pauseSec, 0.12));
    const totalSamples = Math.min(2880000, Math.round(totalSec * sampleRate));
    const segments = [];
    let cursor = Math.round(0.06 * sampleRate);
    words.forEach((word, idx) => {
      const durSamples = Math.round(wordDurations[idx] * sampleRate);
      segments.push({ word, startSample: cursor, endSample: cursor + durSamples, f0: baseFreq * (1 + ((idx % 3) - 1) * 0.06) });
      cursor += durSamples + Math.round(pauseSec * sampleRate);
    });
    const bytes = encodeMonoWav(totalSamples, i => {
      const seg = segments.find(s => i >= s.startSample && i < s.endSample);
      if (!seg) return 0;
      const local = (i - seg.startSample) / Math.max(1, seg.endSample - seg.startSample);
      const t = i / sampleRate;
      const env = Math.sin(Math.PI * local) ** 0.55;
      const f0 = seg.f0 * (1 - 0.08 * local);
      const formant1 = Math.sin(2 * Math.PI * f0 * t) * 0.24 + Math.sin(2 * Math.PI * f0 * 2 * t) * 0.14;
      const formant2 = Math.sin(2 * Math.PI * (f0 * 3.1) * t) * 0.08;
      return env * (formant1 + formant2);
    });
    return {
      bytes,
      voiceModel: `${voice}-local-formant-fallback`,
      wordTimings: segments.map(s => ({
        word: s.word,
        start: +(s.startSample / sampleRate).toFixed(3),
        end: +(s.endSample / sampleRate).toFixed(3)
      }))
    };
  }

  root.StudioPcmAudio = {
    encodeMonoWav,
    normalizeWavTo48kMono,
    detectSpeechWordOnsets,
    synthesizeLocalSpeechWav
  };
})(globalThis);
