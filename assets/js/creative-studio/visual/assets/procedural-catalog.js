(function (root) {
  'use strict';
  // Paths use a common 100-unit coordinate system and are authored locally.
  const definitions = [
    ['workflow','business','Workflow|Flujo de trabajo|Arbejdsgang','process workflow steps approval','M8 27H30V73H8Z M40 27H62V73H40Z M72 27H94V73H72Z M30 50H40 M62 50H72'],
    ['organization','business','Organization|Organización|Organisation','organization hierarchy team leadership','M40 10H60V28H40Z M15 70H35V90H15Z M65 70H85V90H65Z M50 28V50H25V70 M50 50H75V70'],
    ['roadmap','business','Roadmap|Hoja de ruta|Køreplan','roadmap milestones delivery timeline','M8 70H92 M20 70V32H38L34 40L38 48H20 M58 70V15H82L76 24L82 33H58'],
    ['briefcase','business','Briefcase|Maletín|Mappe','business work documents jobs','M10 31H90V82H10Z M37 31V17H63V31 M10 49L50 61L90 49 M44 53H56V66H44Z'],
    ['ledger','business','Ledger|Libro mayor|Regnskab','accounting ledger invoices budget','M18 10H82V90H18Z M28 10V90 M39 29H71 M39 48H71 M39 67H71 M58 22V74'],
    ['book','education','Open book|Libro abierto|Åben bog','book reading literature literacy','M50 32Q20 12 8 24V77Q30 69 50 87Q70 69 92 77V24Q80 12 50 32V87 M19 38Q30 36 40 43 M60 43Q70 36 81 38'],
    ['orbit','education','Orbit|Órbita|Kredsløb','astronomy planet orbit seasons','M12 50C12 17 88 17 88 50S12 83 12 50Z M60 50A10 10 0 1 1 40 50A10 10 0 1 1 60 50Z M88 38A6 6 0 1 1 76 38A6 6 0 1 1 88 38Z'],
    ['molecule','education','Molecule|Molécula|Molekyle','chemistry molecule bond atoms','M43 43L24 24 M57 43L76 24 M50 60V79 M60 50A10 10 0 1 1 40 50A10 10 0 1 1 60 50Z M29 19A8 8 0 1 1 13 19A8 8 0 1 1 29 19Z M87 19A8 8 0 1 1 71 19A8 8 0 1 1 87 19Z M58 87A8 8 0 1 1 42 87A8 8 0 1 1 58 87Z'],
    ['layers','education','Cross-section|Corte transversal|Tværsnit','geology geology strata soil fossils','M8 30L48 9L92 29L52 50Z M8 49L52 69L92 48 M8 69L52 89L92 68'],
    ['wave','education','Wave|Onda|Bølge','physics wave sound oscillation frequency','M8 52H92 M10 52Q20 10 30 52T50 52T70 52T90 52'],
    ['lock','security','Padlock|Candado|Hængelås','password passphrase lock credential authentication','M19 43H81V89H19Z M32 43V30A18 18 0 0 1 68 30V43 M50 59V75'],
    ['shield','security','Shield|Escudo|Skjold','security password protect defense privacy','M50 9L84 22V48Q84 74 50 92Q16 74 16 48V22Z M32 50L44 62L68 37'],
    ['key','security','Key|Llave|Nøgle','password encryption credential passkey access','M58 39A21 21 0 1 1 16 39A21 21 0 1 1 58 39Z M50 55L82 87L90 79L80 69L72 77 M40 39H34'],
    ['two-factor','security','Two factors|Dos factores|To faktorer','password second factor authentication otp verification','M13 22H56V72H13Z M61 35H87V87H61Z M22 45L31 54L46 37 M68 57L73 62L81 52 M69 78H79'],
    ['firewall','security','Firewall|Cortafuegos|Firewall','security network isolation defense firewall password','M13 21H87V79H13Z M13 40H87 M13 60H87 M35 21V40 M66 21V40 M50 40V60 M35 60V79 M66 60V79'],
    ['columns','data','Column chart|Gráfico de columnas|Søjlediagram','statistics chart compare quantities data','M11 12V87H93 M22 86V58H37V86 M46 86V36H61V86 M70 86V18H85V86'],
    ['scatter','data','Scatter plot|Gráfico de dispersión|Punktdiagram','statistics relationship correlation data','M11 14V86H91 M33 69H34 M46 53H47 M42 63H43 M66 40H67 M73 24H74 M78 36H79'],
    ['table','data','Table|Tabla|Tabel','data table records spreadsheet grid','M10 17H90V83H10Z M10 37H90 M10 60H90 M37 17V83 M65 17V83'],
    ['filter','data','Funnel|Embudo|Tragt','data filter funnel selection transform','M8 16H92L62 54V78L38 89V54Z M23 32H77'],
    ['network','data','Network|Red|Netværk','data network graph relationships connections','M17 22L49 50L80 20 M49 50L78 80 M49 50L20 80 M17 22V23 M80 20V21 M78 80V81 M20 80V81 M49 50V51'],
    ['calendar','utility','Calendar|Calendario|Kalender','calendar schedule date planning events','M13 20H87V85H13Z M13 40H87 M33 11V28 M67 11V28 M28 55H37 M48 55H57 M68 55H77 M28 70H37 M48 70H57'],
    ['compass','utility','Compass|Brújula|Kompas','compass orientation navigation direction map','M91 50A41 41 0 1 1 9 50A41 41 0 1 1 91 50Z M66 30L58 58L34 70L42 42Z'],
    ['timer','utility','Timer|Temporizador|Timer','timer duration clock time countdown','M86 57A36 36 0 1 1 14 57A36 36 0 1 1 86 57Z M50 57V34 M41 9H59 M50 9V21 M75 28L83 20'],
    ['checklist','utility','Checklist|Lista de comprobación|Tjekliste','checklist tasks password audit verification','M17 15H83V87H17Z M26 35L31 40L38 29 M47 36H72 M26 54L31 59L38 48 M47 55H72 M26 73L31 78L38 67 M47 74H72'],
    ['location','utility','Location pin|Marcador de ubicación|Placeringsmarkør','map location geography places coordinates','M50 93Q19 59 19 39A31 31 0 0 1 81 39Q81 59 50 93Z M61 38A11 11 0 1 1 39 38A11 11 0 1 1 61 38Z']
  ];
  const parameters = {
    workflow: ['steps', 2, 6, 3], organization: ['branches', 2, 5, 2],
    orbit: ['satellites', 1, 5, 1], firewall: ['rows', 2, 5, 3], table: ['columns', 2, 6, 3]
  };
  const diagrams = new Set(['workflow','organization','roadmap','orbit','molecule','layers','wave','two-factor','columns','scatter','table','filter','network']);
  const entries = Object.freeze(definitions.map(([id, category, label, tags, path]) =>
    Object.freeze({ id, version: 1, category, label: Object.freeze(label.split('|')), tags, path,
      kind:diagrams.has(id)?'diagram':'image', purpose:diagrams.has(id)?'explain':'identify',
      parameter: parameters[id] })));
  const byId = new Map(entries.map(entry => [entry.id, entry]));

  function valid(value) {
    if (value === undefined || value === null) return true;
    if (!value || Object.keys(value).some(key => !['id', 'version', 'count'].includes(key))) return false;
    const entry = byId.get(value.id);
    return entry?.version === value.version && (entry.parameter
      ? Number.isInteger(value.count) && value.count >= entry.parameter[1] && value.count <= entry.parameter[2]
      : value.count === undefined);
  }

  function reference(value) {
    if (value == null) return true;
    if (typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).some(key=>!['id','version','count'].includes(key)) ||
      typeof value.id !== 'string' || !/^[a-z0-9-]{1,60}$/.test(value.id) ||
      !Number.isInteger(value.version) || value.version < 1 || value.version > 1000) return false;
    if (byId.get(value.id)?.version === value.version) return valid(value);
    return value.count === undefined || (Number.isInteger(value.count) && value.count>=1 && value.count<=32);
  }

  function draw(ctx, value, box, color) {
    const entry = byId.get(value?.id);
    if (!entry || !valid(value)) return;
    const side = Math.min(box.width, box.height);
    ctx.save();
    ctx.translate(box.x + (box.width - side) / 2, box.y + (box.height - side) / 2);
    ctx.scale(side / 100, side / 100);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.7;
    ctx.lineJoin = ctx.lineCap = 'round';
    const n = value.count;
    let path = entry.path;
    if (entry.id === 'workflow') {
      const step = 86 / n;
      path = Array.from({ length: n }, (_, i) => {
        const left = 7 + i * step;
        return `M${left} 28h${step - 6}v44h-${step - 6}Z ${i < n - 1 ? `M${left + step - 6} 50h6` : ''}`;
      }).join(' ');
    } else if (entry.id === 'organization') {
      path = 'M40 12H60V31H40Z M50 31V53 M12 53H88 ' +
        Array.from({ length:n }, (_, i) => {
          const x = 12 + 76 * i / (n - 1);
          return `M${x} 53V71 M${x-7} 71h14v17h-14Z`;
        }).join(' ');
    } else if (entry.id === 'orbit') {
      path = entry.path.split(' M88 38')[0] + Array.from({ length:n }, (_, i) => {
        const angle = i * 2 * Math.PI / n;
        const x = 50 + 37 * Math.cos(angle), y = 50 + 25 * Math.sin(angle);
        return ` M${x+4} ${y}a4 4 0 1 1 -8 0a4 4 0 1 1 8 0Z`;
      }).join('');
    } else if (entry.id === 'firewall') {
      const h = 62 / n;
      path = 'M12 19H88V81H12Z ' + Array.from({length:n}, (_, i) => {
        const y = 19 + i * h;
        return `${i ? `M12 ${y}H88` : ''} M${i % 2 ? 50 : 34} ${y}v${h}`;
      }).join(' ');
    } else if (entry.id === 'table') {
      path = 'M10 17H90V83H10Z M10 37H90 M10 60H90 ' +
        Array.from({ length:n-1 }, (_, i) => `M${10 + 80 * (i+1)/n} 17V83`).join(' ');
    }
    ctx.stroke(new Path2D(path));
    ctx.restore();
  }

  const concepts = [
    ['password', 'contraseña contraseñas credencial credenciales', 'adgangskode adgangskoder kodeord'],
    ['workflow process', 'flujo proceso procesos', 'arbejdsgang arbejdsgange proces'],
    ['team organization', 'equipo organización jerarquía', 'hold organisation hierarki'],
    ['data statistics', 'datos estadísticas gráfico', 'data statistik diagram'],
    ['table records', 'tabla registros hoja', 'tabel poster regneark'],
    ['chemistry molecule', 'química molécula átomos', 'kemi molekyle atomer'],
    ['security protect', 'seguridad proteger protección', 'sikkerhed beskytte beskyttelse'],
    ['schedule roadmap', 'calendario planificación hitos', 'kalender planlægning milepæle']
  ];
  function suggest(query, locale = 0) {
    const tokens = new Set(query.toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu) || []);
    for (const concept of concepts) {
      if (locale && concept[locale].split(' ').some(word=>tokens.has(word))) {
        for (const word of concept[0].split(' ')) tokens.add(word);
      }
    }
    return entries.map(entry => {
      const terms = new Set((entry.tags + ' ' + entry.label[locale]).toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu));
      return { entry, score: [...tokens].filter(token => terms.has(token)).length };
    }).filter(match => match.score).sort((a,b) => b.score-a.score).slice(0,5).map(match => match.entry);
  }

  root.StudioProceduralCatalog = { entries, get: id => byId.get(id), valid, reference, draw, suggest };
  if (typeof module !== 'undefined') module.exports = root.StudioProceduralCatalog;
})(typeof window === 'undefined' ? globalThis : window);
