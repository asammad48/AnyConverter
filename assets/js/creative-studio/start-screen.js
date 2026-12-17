/**
 * Start screen for the Creative Studio: three common jobs up front, the full
 * editor behind "advanced". It only drives controls the editor already has.
 * Not shown for #editor links, or to automated browsers (tests and
 * scripts/toon-shorts.js work on the editor directly) unless ?start is given.
 */
(function () {
  'use strict';

  const main = document.getElementById('main-content');
  if (!main) return;
  const forced = new URLSearchParams(location.search).has('start');
  if (location.hash === '#editor' || (navigator.webdriver && !forced)) return;

  const copy = {
    en: {
      title: 'What do you want to make?',
      sub: 'Pick one to start. You can change everything later.',
      topic: ['Video from a topic', 'Type a topic. AI writes the script, paints the pictures and adds the voices.', 'Needs a free Kaggle account · about 1 hour', 'Start'],
      template: ['Video from a template', 'Pick a ready-made layout, change the text and export your video.', 'No account needed · a few minutes', 'Choose a template'],
      graphics: ['Thumbnail or business card', 'Add your text, image or QR code and download the result.', 'No account needed · PNG or print PDF'],
      thumbnail: 'Thumbnail', card: 'Business card',
      advanced: 'Open the advanced editor', back: '← Start', popular: 'Most popular'
    },
    es: {
      title: '¿Qué quieres crear?',
      sub: 'Elige una opción para empezar. Luego puedes cambiarlo todo.',
      topic: ['Video a partir de un tema', 'Escribe un tema. La IA redacta el guion, pinta las imágenes y añade las voces.', 'Cuenta gratuita de Kaggle · aprox. 1 hora · videos en inglés', 'Empezar'],
      template: ['Video desde una plantilla', 'Elige un diseño listo, cambia el texto y exporta tu video.', 'Sin cuenta · unos minutos', 'Elegir plantilla'],
      graphics: ['Miniatura o tarjeta de visita', 'Añade tu texto, imagen o código QR y descarga el resultado.', 'Sin cuenta · PNG o PDF para imprimir'],
      thumbnail: 'Miniatura', card: 'Tarjeta de visita',
      advanced: 'Abrir el editor avanzado', back: '← Inicio', popular: 'El más popular'
    },
    da: {
      title: 'Hvad vil du lave?',
      sub: 'Vælg én for at begynde. Du kan ændre alt bagefter.',
      topic: ['Video ud fra et emne', 'Skriv et emne. AI skriver manuskriptet, maler billederne og tilføjer stemmerne.', 'Gratis Kaggle-konto · ca. 1 time · videoer på engelsk', 'Start'],
      template: ['Video fra en skabelon', 'Vælg et færdigt layout, ret teksten og eksportér din video.', 'Ingen konto · få minutter', 'Vælg en skabelon'],
      graphics: ['Miniature eller visitkort', 'Tilføj tekst, billede eller QR-kode, og hent resultatet.', 'Ingen konto · PNG eller PDF til print'],
      thumbnail: 'Miniature', card: 'Visitkort',
      advanced: 'Åbn den avancerede editor', back: '← Start', popular: 'Mest populær'
    }
  };
  const t = copy[(document.documentElement.lang || 'en').slice(0, 2)] || copy.en;

  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  };
  const button = (className, text, action) => {
    const node = make('button', className, text);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  };

  const style = make('style', null, `
    .cs-start{position:fixed;left:0;right:0;top:56px;bottom:0;z-index:90;overflow-y:auto;display:flex;padding:32px 20px;background:var(--color-bg,#F7F6F3);color:var(--color-text,#151515)}
    .cs-start[hidden]{display:none}
    .cs-start-inner{width:100%;max-width:1060px;margin:auto;text-align:center}
    .cs-start-title{margin:0 0 8px;font-size:clamp(24px,4vw,34px);line-height:1.2;color:inherit}
    .cs-start-sub{margin:0 0 28px;font-size:16px;color:var(--color-text-2,#5f5750)}
    .cs-start-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;text-align:left}
    .cs-start-card{position:relative;display:flex;flex-direction:column;gap:10px;padding:26px 22px 22px;border-radius:18px;background:var(--color-surface,#fff);border:1px solid var(--color-border,#DDD8D0);box-shadow:0 6px 20px rgba(0,0,0,.05)}
    .cs-start-card.is-main{border:2px solid #B04A45}
    .cs-start-popular{position:absolute;top:-11px;left:20px;padding:3px 10px;border-radius:999px;background:#B04A45;color:#fff;font-size:11px;font-weight:700;letter-spacing:.5px;text-transform:uppercase}
    .cs-start-icon{font-size:34px;line-height:1}
    .cs-start-card h2{margin:0;font-size:19px;line-height:1.3;color:inherit}
    .cs-start-card p{margin:0;font-size:14px;line-height:1.5;color:var(--color-text-2,#5f5750)}
    .cs-start-card .cs-start-meta{font-size:12px;flex:1}
    .cs-start-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}
    .cs-start-go{flex:1 1 auto;min-height:44px;padding:10px 14px;border:0;border-radius:999px;background:#B04A45;color:#fff;font:inherit;font-size:14px;font-weight:700;cursor:pointer}
    .cs-start-go:hover{background:#8E302C}
    .cs-start-advanced{margin-top:26px;min-height:44px;padding:10px 18px;border:1px solid var(--color-border,#DDD8D0);border-radius:999px;background:transparent;color:inherit;font:inherit;font-size:14px;cursor:pointer}
    .cs-start-advanced:hover{border-color:#B04A45}
    .cs-start-go:focus-visible,.cs-start-advanced:focus-visible{outline:3px solid currentColor;outline-offset:2px}
    @media(max-width:860px){.cs-start{padding:24px 16px}.cs-start-grid{grid-template-columns:1fr;gap:22px}}
  `);
  document.head.append(style);

  const screen = make('section', 'cs-start');
  screen.id = 'cs-start';
  screen.setAttribute('aria-labelledby', 'cs-start-title');

  function show(visible) {
    screen.hidden = !visible;
    main.inert = visible;
  }
  function chooseMode(mode) {
    show(false);
    const select = document.getElementById('cs-mode-select');
    if (!select) return;
    select.value = mode;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function openTemplates() {
    show(false);
    document.getElementById('cs-storyboard-open')?.click();
    const remix = document.querySelector('details.cs-template-remix');
    if (!remix) return;
    remix.closest('dialog')?.querySelectorAll('details[open]').forEach(node => { node.open = false; });
    remix.open = true;
    requestAnimationFrame(() => {
      remix.scrollIntoView({ block: 'start' });
      remix.querySelector('select')?.focus({ preventScroll: true });
    });
  }
  function openTopic() {
    // A modal window: it opens over this screen, and closing it comes back here.
    const open = document.getElementById('cs-btn-topic');
    if (open) open.click();
    else show(false);
  }

  function card(icon, text, actions, popular) {
    const node = make('div', popular ? 'cs-start-card is-main' : 'cs-start-card');
    if (popular) node.append(make('span', 'cs-start-popular', t.popular));
    const symbol = make('span', 'cs-start-icon', icon);
    symbol.setAttribute('aria-hidden', 'true');
    const row = make('div', 'cs-start-actions');
    for (const [label, action] of actions) row.append(button('cs-start-go', label, action));
    node.append(symbol, make('h2', null, text[0]), make('p', null, text[1]), make('p', 'cs-start-meta', text[2]), row);
    return node;
  }

  const inner = make('div', 'cs-start-inner');
  const title = make('h2', 'cs-start-title', t.title);
  title.id = 'cs-start-title';
  const grid = make('div', 'cs-start-grid');
  grid.append(
    card('🎬', t.topic, [[t.topic[3], openTopic]], true),
    card('🧩', t.template, [[t.template[3], openTemplates]]),
    card('🖼️', t.graphics, [[t.thumbnail, () => chooseMode('thumbnail')], [t.card, () => chooseMode('business-card')]])
  );
  inner.append(title, make('p', 'cs-start-sub', t.sub), grid, button('cs-start-advanced', t.advanced, () => show(false)));
  screen.append(inner);
  main.before(screen);

  const back = button('cs-btn', t.back, () => show(true));
  back.id = 'cs-btn-start';
  document.querySelector('.cs-header-left')?.prepend(back);

  show(true);
})();
