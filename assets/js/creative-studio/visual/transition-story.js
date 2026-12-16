(function (root) {
  'use strict';

  function create(locale) {
    const base = root.StudioMotionShowreel.create(locale);
    const text = {
      en: [
        ['Closing time', 'Pico had one last delivery to stamp.'],
        ['Special delivery', 'The envelope came in faster than expected.'],
        ['No return address', 'Stamped. Delivered. Definitely not opened.'],
        ['Room 13', 'The address was for the room across the hall.'],
        ['Anyone there?', 'The doorway stayed empty.'],
        ['Stay very still', 'Something answered without moving.'],
        ['Express delivery', 'Pico left the answer in the hall.']
      ],
      es: [
        ['Hora de cerrar', 'A Pico le quedaba un envío por sellar.'],
        ['Entrega especial', 'El sobre llegó más rápido de lo esperado.'],
        ['Sin remitente', 'Sellado. Entregado. Por supuesto, sin abrir.'],
        ['Sala 13', 'La dirección era la sala frente al pasillo.'],
        ['¿Hay alguien?', 'La puerta seguía vacía.'],
        ['No te muevas', 'Algo respondió sin moverse.'],
        ['Entrega urgente', 'Pico dejó la respuesta en el pasillo.']
      ],
      da: [
        ['Lukketid', 'Pico havde én sidste levering at stemple.'],
        ['Særlig levering', 'Kuverten kom hurtigere end forventet.'],
        ['Ingen afsender', 'Stemplet. Leveret. Bestemt ikke åbnet.'],
        ['Rum 13', 'Adressen var rummet på den anden side af gangen.'],
        ['Er der nogen?', 'Døråbningen var stadig tom.'],
        ['Stå helt stille', 'Noget svarede uden at bevæge sig.'],
        ['Ekspreslevering', 'Pico efterlod svaret i gangen.']
      ]
    };
    const copy = text[locale] || text.en;
    const lengths = [135, 155, 154, 116, 144, 135, 130];
    const sources = [0, 1, 2, 3, 4, 4, 2];
    const shots = sources.map((source, i) => {
      const shot = new root.ReferenceShot(structuredClone(base.shots[source]));
      Object.assign(shot, { id: 'closing-time-' + (i + 1), durationFrames: lengths[i],
        title: copy[i][0], headline: copy[i][0], subhead: copy[i][1] });
      shot.customData.typography.caption = { startFrame: 22, endFrame: lengths[i] - 22 };
      return shot;
    });
    const cover = (i, x, y, scale, angle) => {
      shots[i].customData.sharedProp = { sharedId: 'delivery-envelope', x, y, scale, angle };
      shots[i].customData.motion.layers = shots[i].customData.motion.layers.filter(layer => layer.id !== 'prop');
    };
    shots[0].customData.motion.subjectVisual = 'stamp-desk';
    shots[0].customData.motion.layers = shots[0].customData.motion.layers.filter(layer => !layer.id.startsWith('entry-'));
    shots[0].customData.typography.title.size = 78;
    cover(1, .78, .61, .115, -12);
    cover(2, .64, .62, .15, 2);
    shots[2].customData.sharedElements = [...root.StudioChoreography.descriptors(shots[2]), {
      sharedId: 'room-key', appearance: { primitive: 'key', color: '#76d8ca' },
      transform: { x: .79, y: .60, scale: .12, angle: -25 }, entrance: { start: 56, end: 70 }
    }];
    delete shots[2].customData.sharedProp;
    shots[3].customData.sharedElements = [{
      sharedId: 'room-key', appearance: { primitive: 'key', color: '#76d8ca' },
      transform: { x: .67, y: .54, scale: .092, angle: 8 }
    }];
    cover(6, .68, .59, .115, 9);
    shots[6].customData.sharedProp.entrance = { start: 29, end: 37 };
    shots[1].customData.sharedProp.entrance = { start: 18, end: 44 };
    shots[1].customData.continuityGaze = 1;
    shots[3].customData.motion.subjectVisual = 'empty-doorway';
    shots[4].customData.motion.subjectVisual = 'empty-doorway';
    shots[4].customData.motion.layers = [];
    shots[5].customData.motion.layers = [{ id: 'camera', tracks: [{ property: 'shake',
      keys: [{ frame: 0, value: 0 }, { frame: 11, value: .009 }, { frame: 23, value: 0 }] }] }];
    shots[6].customData.motion.layers = [{ id: 'puppet', actions: [{ name: 'exit', start: 31, duration: 40 }] },
      { id: 'camera', tracks: [
        { property: 'x', keys: [{ frame: 0, value: -.12, ease: 'easeOutExpo' }, { frame: 15, value: 0 }] },
        { property: 'shake', keys: [{ frame: 0, value: .008 }, { frame: 14, value: 0 }] }
      ] }];
    // Both scenes acknowledge each explicit edit point with the same project frame.
    const transitions = [
      [1, 'shape', 16, 'The stamp gives way to the delivery desk.'],
      [2, 'shared', 20, 'Carry the envelope through Pico’s reaction.'],
      [3, 'shared', 14, 'Carry the key to the room across the hall.'],
      [4, 'cut', 0, 'Hold on the empty room.'],
      [5, 'silhouette', 11, 'Cut to the occupied doorway after the hold.'],
      [6, 'smear', 8, 'Whip back as Pico retreats.']
    ].map(([index, type, overlap, beat]) => ({
      from: shots[index - 1].id, to: shots[index].id, type, overlap, duration: overlap,
      beat, pre: type === 'silhouette' ? 5 : 0, clearText: type === 'shape' || type === 'smear', ease: type === 'shared' ? 'bezier' : 'linear', direction: 'left', mask: 'gradient'
    }));
    const project = { ...base, title: { en: 'Closing Time', es: 'Hora de cerrar', da: 'Lukketid' }[locale] || 'Closing Time',
      visualDirection: 'transition-story', shots, transitions };
    root.StudioTransitionEngine.schedule(project);
    const audioClips = [
      ['inbox', 0, 4.2, 'saas', .47],
      ['delivery', 4, 9.8, 'comedy', .57],
      ['prop-hit', 0, .27, 'door-hit', .84, shots[1].id, 44],
      ['hall', 13.7, 16.3, 'suspense', .63],
      ['door-hit', 0, .58, 'door-hit', .78, shots[5].id, 5]
    ].map(([clipId, start, seconds, theme, volume, shotId, offsetFrames]) => {
      const pcmData = root.CreativeDirector.synthesizeAudibleAudio(seconds, theme, 48000);
      return { clipId, startSample: Math.round(start * 48000), durationSamples: pcmData.length, volume, theme, pcmData, shotId, offsetFrames };
    });
    project.audioClips = audioClips;
    root.StudioTransitionEngine.schedule(project);
    return project;
  }

  root.StudioTransitionStory = { create };
})(window);
