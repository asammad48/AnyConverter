(function (root) {
  'use strict';
  const registry = root.StudioShotRegistry;
  const composition = root.StudioShotComposition;
  const copy = {
    open: ['Shot gallery', 'Galería de planos', 'Klipgalleri'],
    edit: ['Shot layers', 'Capas del plano', 'Kliplag'],
    search: ['Search shots', 'Buscar planos', 'Søg efter klip'],
    purpose: ['Purpose', 'Propósito', 'Formål'],
    all: ['All purposes', 'Todos los propósitos', 'Alle formål'],
    hook: ['Hook · establish interest', 'Gancho · genera interés', 'Anslag · skab interesse'],
    explain: ['Explain · show how it works', 'Explicación · muestra el proceso', 'Forklaring · vis hvordan det virker'],
    proof: ['Proof · support a claim', 'Prueba · apoya una afirmación', 'Bevis · understøt et udsagn'],
    story: ['Story · stage a narrative beat', 'Historia · representa un momento', 'Fortælling · iscenesæt en handling'],
    suspense: ['Suspense · build anticipation', 'Suspenso · crea expectación', 'Spænding · opbyg forventning'],
    payoff: ['Payoff · close with an action', 'Cierre · termina con una acción', 'Afslutning · slut med en handling'],
    guidance: ['Alternate purpose, framing and pace as the story develops.', 'Alterna propósito, encuadre y ritmo a lo largo de la historia.', 'Variér formål, beskæring og tempo, efterhånden som historien udvikler sig.'],
    close: ['Close gallery', 'Cerrar galería', 'Luk galleri'],
    empty: ['No matching shots', 'No hay planos que coincidan', 'Ingen klip matcher'],
    newSequence: ['Gallery sequence', 'Secuencia de galería', 'Gallerisekvens'],
    target: ['Insert into', 'Insertar en', 'Indsæt i'],
    owned: ['I own publishing rights to this media', 'Tengo los derechos de publicación de este recurso', 'Jeg har udgivelsesrettighederne til dette medie'],
    recorded: ['Rights recorded', 'Derechos registrados', 'Rettigheder registreret'],
    unresolved: ['Specify a recognized license and credit or declare ownership', 'Indica una licencia reconocida y su crédito o declara la titularidad', 'Angiv en anerkendt licens og kreditering, eller erklær ejerskab'],
    confirmation: ['Confirm the publishing rights and terms', 'Confirma los derechos y condiciones de publicación', 'Bekræft udgivelsesrettigheder og vilkår'],
    restricted: ['License terms restrict publication', 'La licencia restringe la publicación', 'Licensen begrænser udgivelse'],
    cacheRightsError: ['Rights saved in project. Cache update failed.', 'Derechos guardados en el proyecto. No se actualizó la caché.', 'Rettigheder gemt i projektet. Cachen blev ikke opdateret.'],
    treatmentFilters: ['Some color looks require browser canvas filters.', 'Algunos estilos de color requieren filtros de lienzo del navegador.', 'Nogle farveudtryk kræver browserens lærredsfiltre.'],
    treatmentAsset: ['Select a file to use media treatments.', 'Selecciona un archivo para aplicar tratamientos.', 'Vælg en fil for at bruge mediebehandling.'],
    treatmentCover: ['Focal point and parallax require Cover.', 'El punto focal y el paralaje requieren Rellenar.', 'Fokuspunkt og parallakse kræver Udfyld.'],
    treatmentPivot: ['The pose pivot controls focal placement.', 'El pivote de pose controla el encuadre.', 'Posens anker styrer placeringen.'],
    treatmentOverlay: ['Choose a device frame or set glare above zero to edit overlay timing.', 'Elige un marco o aumenta el brillo para editar el intervalo.', 'Vælg en enhedsramme eller tilføj genskin for at ændre tidsintervallet.'],
    treatmentColor: ['Enable a frame, shadow or stroke to use this color.', 'Activa marco, sombra o trazo para usar este color.', 'Aktivér ramme, skygge eller kontur for at bruge farven.'],
    rightsConfirmed: ['I reviewed the source license and restrictions', 'He revisado la licencia y las restricciones', 'Jeg har gennemgået licens og vilkår'],
    attributionRequired: ['Attribution required', 'Requiere atribución', 'Kreditering påkrævet'],
    shareAlike: ['Share-alike terms', 'Condiciones de compartir igual', 'Del på samme vilkår'],
    privacyStrip: ['Remove photo metadata on import', 'Eliminar metadatos de la foto al importar', 'Fjern fotometadata ved import'],
    licenseId: ['License identifier', 'Identificador de licencia', 'Licens-id'],
    licenseUrl: ['License URL', 'URL de licencia', 'Licensadresse'],
    creator: ['Creator', 'Autoría', 'Skaber'],
    modifications: ['Modifications', 'Modificaciones', 'Ændringer'],
    assets: ['Assets', 'Recursos', 'Aktiver'],
    contact: ['Contact target is out of reach', 'El objetivo queda fuera de alcance', 'Kontaktpunktet er uden for rækkevidde'],
    collision: ['Scene objects or paths overlap', 'Los objetos o trayectorias se superponen', 'Sceneobjekter eller stier overlapper'],
    preparingMedia: ['Decoding requested frame', 'Decodificando el fotograma solicitado', 'Afkoder det valgte billede'],
    footageBehavior: ['Footage is silent. Short clips hold the last frame. Longer clips stop with the shot.', 'El vídeo no aporta audio. Los clips cortos mantienen el último fotograma y los largos se cortan al final del plano.', 'Videolyden bruges ikke. Korte klip fastholder sidste billede. Lange klip stopper med scenen.'],
    missing: ['Media missing. Select a replacement or use the illustration.', 'Archivo no disponible. Selecciona otro o usa la ilustración.', 'Mediet er utilgængeligt. Vælg en anden fil eller brug illustrationen.'],
    formatMismatch: ['The headline disagrees with the declared format visible in the media.', 'El titular no coincide con el formato visible declarado.', 'Overskriften stemmer ikke med det angivne synlige format.'],
    budgetError: ['This project has reached its local media budget. Try a smaller file or a smaller project.', 'Este proyecto alcanzó su límite de medios locales. Prueba con un archivo o proyecto más pequeño.', 'Projektet har nået grænsen for lokale medier. Prøv en mindre fil eller et mindre projekt.'],
    upscale: ['Media enlarged beyond source resolution', 'Archivo ampliado más allá de su resolución original', 'Mediet forstørres ud over kildeopløsningen'],
    poseAtlas: ['Pose atlas', 'Atlas de poses', 'Posesamling'],
    columns: ['Columns', 'Columnas', 'Kolonner'],
    rows: ['Rows', 'Filas', 'Rækker'],
    applyGrid: ['Use grid', 'Usar cuadrícula', 'Brug gitter'],
    clearGrid: ['Remove atlas settings', 'Quitar ajustes del atlas', 'Fjern poseindstillinger'],
    poseName: ['Pose name', 'Nombre de la pose', 'Posenavn'],
    role: ['Role', 'Función', 'Rolle'],
    idle: ['Idle', 'Reposo', 'Hvile'],
    talk: ['Talk', 'Habla', 'Tale'],
    react: ['React', 'Reacción', 'Reaktion'],
    pivotX: ['Pivot X', 'Pivote X', 'Anker X'],
    pivotY: ['Pivot Y', 'Pivote Y', 'Anker Y'],
    earlier: ['Move earlier', 'Mover antes', 'Flyt frem'],
    later: ['Move later', 'Mover después', 'Flyt tilbage'],
    alphaPresent: ['Transparency detected', 'Transparencia detectada', 'Gennemsigtighed fundet'],
    alphaMissing: ['No transparency detected', 'Sin transparencia', 'Ingen gennemsigtighed fundet'],
    alphaEdge: ['Pose edges on dark and light backgrounds', 'Bordes de la pose en fondos oscuro y claro', 'Posens kanter på mørk og lys baggrund'],
    gridError: ['Use up to 32 cells that evenly divide the image.', 'Usa hasta 32 celdas que dividan la imagen por igual.', 'Brug op til 32 celler, som deler billedet ligeligt.'],
    treatment: ['Media treatment', 'Tratamiento de medios', 'Mediebehandling'],
    fit: ['Fit', 'Ajuste', 'Tilpasning'],
    mask: ['Media mask', 'Máscara del medio', 'Mediemaske'],
    rectangle: ['Rectangle', 'Rectángulo', 'Rektangel'],
    ellipse: ['Ellipse', 'Elipse', 'Ellipse'],
    treatmentEllipse: ['Corner radius applies to the rectangular mask.', 'El radio de esquina se aplica a la máscara rectangular.',
      'Hjørneradius gælder for den rektangulære maske.'],
    treatmentMaskSize: ['Reduce mask width or height below 100% to move the mask.', 'Reduce el ancho o alto de la máscara por debajo del 100 % para moverla.', 'Gør maskens bredde eller højde mindre end 100 % for at flytte masken.'],
    maskX: ['Mask horizontal position', 'Posición horizontal de la máscara', 'Maskens vandrette placering'],
    maskY: ['Mask vertical position', 'Posición vertical de la máscara', 'Maskens lodrette placering'],
    maskWidth: ['Mask width', 'Ancho de la máscara', 'Maskens bredde'],
    maskHeight: ['Mask height', 'Alto de la máscara', 'Maskens højde'],
    contain: ['Contain', 'Encajar', 'Indpas'],
    cover: ['Cover', 'Rellenar', 'Udfyld'],
    device: ['Device frame', 'Marco de dispositivo', 'Enhedsramme'],
    none: ['None', 'Ninguno', 'Ingen'],
    laptop: ['Laptop', 'Portátil', 'Bærbar'],
    phone: ['Phone', 'Teléfono', 'Telefon'],
    browser: ['Browser', 'Navegador', 'Browser'],
    focalX: ['Horizontal focal point', 'Punto focal horizontal', 'Vandret fokuspunkt'],
    focalY: ['Vertical focal point', 'Punto focal vertical', 'Lodret fokuspunkt'],
    radius: ['Corner radius', 'Radio de esquina', 'Hjørneradius'],
    safe: ['Safe inset', 'Margen seguro', 'Sikker margen'],
    shadow: ['Shadow', 'Sombra', 'Skygge'],
    glare: ['Glare', 'Reflejo', 'Genskin'],
    parallax: ['Parallax', 'Paralaje', 'Parallakse'],
    vignette: ['Vignette', 'Viñeta', 'Vignet'],
    stroke: ['Outline', 'Contorno', 'Omrids'],
    frameColor: ['Frame color', 'Color del marco', 'Rammefarve'],
    overlayStart: ['Frame overlay start (shot fraction)', 'Inicio del marco (fracción del plano)', 'Rammens start (andel af klip)'],
    overlayEnd: ['Frame overlay end (shot fraction)', 'Fin del marco (fracción del plano)', 'Rammens slutning (andel af klip)'],
    look: ['Color treatment', 'Tratamiento de color', 'Farvebehandling'],
    original: ['Original', 'Original', 'Original'],
    monochrome: ['Monochrome', 'Monocromo', 'Monokrom'],
    warm: ['Warm', 'Cálido', 'Varm'],
    cool: ['Cool', 'Frío', 'Kold'],
    duotone: ['Duotone', 'Duotono', 'Duotone'],
    toon: ['Posterized', 'Posterizado', 'Posteriseret'],
    grain: ['Grain', 'Grano', 'Korn'],
    separation: ['Remove top-left background color', 'Quitar color de fondo de la esquina superior izquierda', 'Fjern baggrundsfarven øverst til venstre'],
    contrast: ['Contrast', 'Contraste', 'Kontrast'],
    license: ['License or usage rights', 'Licencia o derechos de uso', 'Licens eller brugsrettigheder'],
    attribution: ['Attribution', 'Atribución', 'Kreditering'],
    sourceUrl: ['Source link', 'Enlace de origen', 'Kildelink'],
    landscape: ['Landscape', 'Horizontal', 'Liggende'],
    portraitSource: ['Portrait', 'Vertical', 'Stående'],
    square: ['Square', 'Cuadrado', 'Kvadratisk'],
    accent: ['Accent color', 'Color de acento', 'Accentfarve'],
    count: ['matching shots', 'planos encontrados', 'matchende klip'],
    append: ['Add to current sequence', 'Añadir a la secuencia actual', 'Føj til den aktuelle sekvens'],
    panel: ['Panel', 'Panel', 'Felt'],
    axis: ['Axis', 'Eje', 'Akse'],
    join: ['Connector', 'Conector', 'Forbindelse'],
    set: ['Set', 'Escenario', 'Scenografi'],
    stage: ['Stage', 'Escena', 'Scene'],
    stamp: ['Arrow', 'Flecha', 'Pil'],
    mark: ['Quote mark', 'Comillas', 'Citattegn'],
    burst: ['Rings', 'Anillos', 'Ringe'],
    orbit: ['Orbit', 'Órbita', 'Bane'],
    underline: ['Underline', 'Subrayado', 'Understregning'],
    baseline: ['Baseline', 'Línea base', 'Grundlinje'],
    links: ['Branches', 'Ramas', 'Grene'],
    'action-plate': ['Action plate', 'Panel de acción', 'Handlingsfelt'],
    shapeFill: ['Shape color', 'Color de forma', 'Formfarve'],
    overflow: ['Text shortened in preview', 'Texto recortado en la vista previa', 'Tekst forkortet i forhåndsvisningen'],
    timeWarning: ['Caption needs a longer reading hold', 'El subtítulo necesita más tiempo', 'Underteksten kræver længere læsetid'],
    geometryWarning: ['Layer extends outside its safe lane', 'La capa supera su zona segura', 'Laget går uden for det sikre område'],
    title: ['Title', 'Título', 'Titel'],
    caption: ['Caption', 'Subtítulo', 'Undertekst'],
    value: ['Value', 'Valor', 'Værdi'],
    unit: ['Unit', 'Unidad', 'Enhed'],
    source: ['Source', 'Fuente', 'Kilde'],
    item: ['Item', 'Elemento', 'Punkt'],
    label: ['Label', 'Etiqueta', 'Mærkat'],
    marker: ['Marker', 'Marcador', 'Markør'],
    action: ['Action', 'Acción', 'Handling'],
    eyebrow: ['Kicker', 'Antetítulo', 'Overlinje'],
    visual: ['Media', 'Imagen', 'Medie'],
    character: ['Character', 'Personaje', 'Figur'],
    reply: ['Reply character', 'Personaje que responde', 'Svarfigur'],
    portrait: ['Portrait', 'Retrato', 'Portræt'],
    prop: ['Prop', 'Objeto', 'Rekvisit'],
    horizontal: ['Horizontal offset', 'Desplazamiento horizontal', 'Vandret forskydning'],
    vertical: ['Vertical offset', 'Desplazamiento vertical', 'Lodret forskydning'],
    scale: ['Scale', 'Escala', 'Størrelse'],
    depth: ['Layer depth', 'Profundidad', 'Lagdybde'],
    fallback: ['Use illustration', 'Usar ilustración', 'Brug illustration'],
    modelError: ['Use a self-contained, untextured glTF or GLB under 12 MiB, or import pre-rendered PNG poses.', 'Usa glTF o GLB autónomo y sin textura de menos de 12 MiB, o importa poses PNG prerenderizadas.', 'Brug en selvstændig glTF eller GLB uden tekstur under 12 MiB, eller importer forhåndsgengivne PNG-poser.'],
    fileError: ['Choose a PNG, JPEG or WebP (up to 15 MiB), a safe SVG (up to 1 MiB), or footage encoded as H.264 MP4 or VP8 WebM (up to 48 MiB).', 'Elige PNG, JPEG o WebP (hasta 15 MiB), SVG seguro (hasta 1 MiB) o vídeo codificado como MP4 H.264 o WebM VP8 (hasta 48 MiB).', 'Vælg PNG, JPEG eller WebP (op til 15 MiB), sikker SVG (op til 1 MiB) eller video kodet som H.264 MP4 eller VP8 WebM (op til 48 MiB).'],
    remove: ['Remove this shot', 'Eliminar este plano', 'Fjern dette klip'],
    chirp: ['Reaction chirp', 'Gorjeo de reacción', 'Reaktionskvidder'],
    revealSound: ['Reveal cue', 'Sonido de revelación', 'Afsløringslyd'],
    soundtrack: ['Instrumental backing', 'Música instrumental', 'Instrumental baggrundsmusik'],
    aspect: ['Aspect ratio', 'Relación de aspecto', 'Billedformat'],
    unknown: ['This shot uses an unsupported or damaged gallery format.', 'Este plano usa un formato de galería no compatible o dañado.', 'Klippet bruger et ukendt eller beskadiget galleriformat.']
    ,"overviewFocus": ["Overview and focus", "Vista general y detalle", "Oversigt og fokus"]
    ,"diagramGroup": ["Node group", "Grupo del nodo", "Nodegruppe"]
    ,"diagramGroups": ["Group names (comma separated)", "Grupos (separados por comas)", "Gruppenavne (kommasepareret)"]
    ,'edgeFrom': ['Source node', 'Nodo de origen', 'Kildenode']
    ,'edgeTo': ['Destination node', 'Nodo de destino', 'Målnode']
    ,"edgeRoute": ["Relationship route", "Trazado de la relación", "Forbindelsens rute"]
    ,"startAnchor": ["Start anchor", "Anclaje inicial", "Startanker"]
    ,"endAnchor": ["End anchor", "Anclaje final", "Slutanker"]
    ,"axisType": ["X-axis type", "Tipo de eje X", "X-aksetype"]
    ,"seriesLabel": ["Series name", "Nombre de serie", "Serienavn"]
    ,"seriesPattern": ["Series pattern", "Patrón de serie", "Seriemønster"]
    ,"chartReveal": ["Chart reveal order", "Orden de aparición", "Visningsrækkefølge"]
    ,"baselineReason": ["Baseline disclosure", "Justificación de la línea base", "Begrundelse for afkortet akse"]
    ,"chartDescription": ["Chart description", "Descripción del gráfico", "Diagrambeskrivelse"]
    ,"chart.invalidReveal": ["Invalid chart reveal order", "Orden de aparición incorrecto", "Ugyldig visningsrækkefølge"]
    ,"diagram.invalidOverview": ["Invalid overview setting", "Configuración de vista general no válida", "Ugyldig oversigtsindstilling"]
    ,'option.flowchart': ["Flowchart", "Diagrama de flujo", "Rutediagram"]
    ,'option.process': ["Process", "Proceso", "Proces"]
    ,'option.comparison': ["Comparison", "Comparación", "Sammenligning"]
    ,'option.concept-map': ["Concept map", "Mapa conceptual", "Begrebskort"]
    ,'option.timeline': ["Timeline", "Cronología", "Tidslinje"]
    ,'option.branch': ["Branch", "Bifurcación", "Forgrening"]
    ,'option.merge': ["Merge", "Convergencia", "Sammenløb"]
    ,'option.grouped': ["Grouped", "Agrupado", "Grupperet"]
    ,'option.horizontal': ["Horizontal", "Horizontal", "Vandret"]
    ,'option.vertical': ["Vertical", "Vertical", "Lodret"]
    ,'option.cards': ["Cards", "Tarjetas", "Kort"]
    ,'option.minimal': ["Minimal", "Minimalista", "Minimalistisk"]
    ,'option.technical': ["Technical", "Técnico", "Teknisk"]
    ,'option.auto': ["Automatic", "Automático", "Automatisk"]
    ,'option.direct': ["Direct", "Directo", "Direkte"]
    ,'option.orthogonal': ["Orthogonal", "Ortogonal", "Retvinklet"]
    ,'option.center': ["Centre", "Centro", "Midte"]
    ,'option.top': ["Top", "Arriba", "Top"]
    ,'option.bottom': ["Bottom", "Abajo", "Bund"]
    ,'option.left': ["Left", "Izquierda", "Venstre"]
    ,'option.right': ["Right", "Derecha", "Højre"]
    ,'option.reach': ["Reach", "Alcance", "Rækkevidde"]
    ,'option.grip': ["Grip", "Agarre", "Greb"]
    ,'option.category': ["Category", "Categoría", "Kategori"]
    ,'option.numeric': ["Numeric", "Numérico", "Numerisk"]
    ,'option.bar': ["Bar", "Barras", "Søjler"]
    ,'option.line': ["Line", "Línea", "Linje"]
    ,'option.area': ["Area", "Área", "Areal"]
    ,'option.series': ["Series", "Serie", "Serie"]
    ,'option.all': ["All", "Todo", "Alle"]
    ,'option.solid': ["Solid", "Sólido", "Ensfarvet"]
    ,'option.stripe': ["Diagonal stripe", "Rayas diagonales", "Skrå striber"]
    ,'option.dot': ["Dots", "Puntos", "Prikker"]
    ,'option.cross': ["Grid", "Cuadrícula", "Gitter"]
    ,phase08Diagram: ['Animated diagram', 'Diagrama animado', 'Animeret diagram']
    ,phase08Chart: ['Animated chart', 'Gráfico animado', 'Animeret diagramgrafik']
    ,addNode: ['Add step', 'Añadir paso', 'Tilføj trin']
    ,stepLabel: ['Step label', 'Etiqueta del paso', 'Trinlabel']
    ,newStep: ['New step', 'Nuevo paso', 'Nyt trin']
    ,addRelationship: ['Add relationship', 'Añadir relación', 'Tilføj relation']
    ,removeRelationship: ['Remove relationship', 'Eliminar relación', 'Fjern relation']
    ,removeNode: ['Remove step', 'Eliminar paso', 'Fjern trin']
    ,moveUp: ['Move earlier', 'Mover antes', 'Flyt tidligere']
    ,moveDown: ['Move later', 'Mover después', 'Flyt senere']
    ,diagramType: ['Diagram type', 'Tipo de diagrama', 'Diagramtype']
    ,diagramDirection: ['Layout direction', 'Dirección del diseño', 'Layoutretning']
    ,diagramStyle: ['Diagram style', 'Estilo del diagrama', 'Diagramstil']
    ,revealOrder: ['Reveal order', 'Orden de aparición', 'Visningsrækkefølge']
    ,chartTitle: ['Chart title', 'Título del gráfico', 'Diagramtitel']
    ,categories: ['Categories (comma separated)', 'Categorías (separadas por comas)', 'Kategorier (kommasepareret)']
    ,values: ['Values (comma separated; blank is missing)', 'Valores (separados; vacío es ausente)', 'Værdier (kommasepareret; tom er manglende)']
    ,rangeMin: ['Axis minimum', 'Mínimo del eje', 'Akseminimum']
    ,rangeMax: ['Axis maximum', 'Máximo del eje', 'Aksemaksimum']
    ,sourceClass: ['Dataset classification', 'Clasificación del conjunto', 'Datasætklassifikation']
    ,documented: ['Documented data', 'Datos documentados', 'Dokumenterede data']
    ,illustrative: ['Illustrative data', 'Datos ilustrativos', 'Illustrative data']
    ,sourceLabel: ['Data source', 'Fuente de datos', 'Datakilde']
    ,sourceUrlP8: ['Source URL', 'URL de la fuente', 'Kilde-URL']
    ,retrievalDate: ['Retrieval date', 'Fecha de consulta', 'Hentedato']
    ,licenseP8: ['License / usage basis', 'Licencia / base de uso', 'Licens / brugsgrundlag']
    ,chartStyle: ['Chart style', 'Estilo del gráfico', 'Diagramstil']
    ,addSeries: ['Add series', 'Añadir serie', 'Tilføj serie']
    ,removeSeries: ['Remove series', 'Eliminar serie', 'Fjern serie']
    ,validationOk: ['Model is valid', 'El modelo es válido', 'Modellen er gyldig']
    ,reducedPreview: ['Reduced-motion preview', 'Vista con movimiento reducido', 'Forhåndsvisning med reduceret bevægelse']
    ,'diagram.unsupportedFields': ['Diagram contains unsupported fields', 'El diagrama contiene campos no compatibles', 'Diagrammet indeholder felter, der ikke understøttes']
    ,'diagram.unsupportedVersion': ['Unsupported diagram version', 'Versión de diagrama no compatible', 'Diagramversionen understøttes ikke']
    ,'diagram.unsupportedType': ['Unsupported diagram type', 'Tipo de diagrama no compatible', 'Diagramtypen understøttes ikke']
    ,'diagram.unsupportedDirection': ['Unsupported layout direction', 'Dirección no compatible', 'Layoutretningen understøttes ikke']
    ,'diagram.nodeLimit': ['Use 2–32 diagram nodes', 'Usa entre 2 y 32 nodos', 'Brug 2–32 diagramnoder']
    ,'diagram.edgeLimit': ['Use no more than 48 relationships', 'Usa como máximo 48 relaciones', 'Brug højst 48 relationer']
    ,'diagram.groupLimit': ['Use no more than 8 groups', 'Usa como máximo 8 grupos', 'Brug højst 8 grupper']
    ,'diagram.duplicateId': ['Diagram identifiers must be unique', 'Los identificadores deben ser únicos', 'Diagram-id’er skal være unikke']
    ,'diagram.invalidNode': ['A diagram node is invalid', 'Un nodo del diagrama no es válido', 'En diagramnode er ugyldig']
    ,'diagram.invalidGroup': ['A diagram group is invalid', 'Un grupo del diagrama no es válido', 'En diagramgruppe er ugyldig']
    ,'diagram.missingGroup': ['A node references a missing group', 'Un nodo hace referencia a un grupo ausente', 'En node henviser til en manglende gruppe']
    ,'diagram.missingTarget': ['A relationship target is missing', 'Falta el destino de una relación', 'Et relationsmål mangler']
    ,'diagram.invalidEdge': ['A diagram relationship is invalid', 'Una relación del diagrama no es válida', 'En diagramrelation er ugyldig']
    ,'diagram.invalidReveal': ['Reveal order contains an invalid item', 'El orden contiene un elemento no válido', 'Visningsrækkefølgen indeholder et ugyldigt element']
    ,'chart.unsupportedFields': ['Chart contains unsupported fields', 'El gráfico contiene campos no compatibles', 'Diagramgrafikken indeholder felter, der ikke understøttes']
    ,'chart.unsupportedVersion': ['Unsupported chart version', 'Versión de gráfico no compatible', 'Diagramversionen understøttes ikke']
    ,'chart.unsupportedType': ['Unsupported chart type', 'Tipo de gráfico no compatible', 'Diagramtypen understøttes ikke']
    ,'chart.invalidLabels': ['Chart title and units are required', 'El título y las unidades son obligatorios', 'Titel og enheder er påkrævet']
    ,'chart.invalidCategories': ['Use 2–60 labeled categories', 'Usa entre 2 y 60 categorías', 'Brug 2–60 navngivne kategorier']
    ,'chart.seriesLimit': ['Use 1–6 data series', 'Usa entre 1 y 6 series', 'Brug 1–6 dataserier']
    ,'chart.duplicateId': ['Series identifiers must be unique', 'Los identificadores de serie deben ser únicos', 'Serie-id’er skal være unikke']
    ,'chart.invalidSeries': ['A data series is invalid or does not match the categories', 'Una serie no es válida o no coincide con las categorías', 'En dataserie er ugyldig eller matcher ikke kategorierne']
    ,'chart.invalidRange': ['Axis minimum must be below its maximum', 'El mínimo debe ser menor que el máximo', 'Akseminimum skal være mindre end maksimum']
    ,'chart.valueOutsideRange': ['A value falls outside the declared axis range', 'Un valor queda fuera del rango declarado', 'En værdi ligger uden for det angivne akseinterval']
    ,'chart.nonzeroBaselineUndisclosed': ['Explain the truncated baseline', 'Explica la línea base truncada', 'Forklar den afkortede grundlinje']
    ,'chart.invalidSource': ['Complete the dataset source and required documentation', 'Completa la fuente y la documentación del conjunto', 'Udfyld datakilden og den krævede dokumentation']
  };
  const formats = { '16:9': [1280, 720], '9:16': [720, 1280], '1:1': [960, 960] };
  const trackId = 'gallery-instrumental';
  const make = (tag, className, value) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (value) element.textContent = value;
    return element;
  };

  class StudioShotGallery {
    constructor(app) {
      this.app = app;
      this.locale = Math.max(0, ['en', 'es', 'da'].indexOf(document.documentElement.lang.slice(0, 2)));
      this.opener = document.getElementById('cs-shot-gallery-open');
      this.host = document.getElementById('cs-shot-gallery-editor');
      this.mobile = document.getElementById('cs-shot-gallery-mobile');
      this.mobile.hidden = false;
      for (const button of [this.opener, this.mobile]) {
        button.textContent = this.tr('open');
        button.addEventListener('click', () => this.open(button));
      }
      this.canvas = app.dom.canvas;
      this.canvas.addEventListener('pointerdown',event=>this.startMediaMove(event));
      this.canvas.addEventListener('pointermove',event=>this.previewMediaMove(event));
      this.canvas.addEventListener('pointerup',event=>this.finishMediaMove(event,true));
      for (const type of ['pointercancel','lostpointercapture']) {
        this.canvas.addEventListener(type,event=>this.finishMediaMove(event,false));
      }
      this.canvas.addEventListener('keydown',event=>this.keyMediaMove(event));
      this.thumbnails = new Map();
    }

    setMediaMoveTarget(target) {
      const previous = this.mediaMove;
      if (previous) {
        if (this.mediaDrag) this.finishMediaMove({pointerId:this.mediaDrag.pointerId},false);
        previous.button.setAttribute('aria-pressed','false');
        previous.help.hidden = true;
        if (previous.tabindex===null) this.canvas.removeAttribute('tabindex');
        else this.canvas.setAttribute('tabindex',previous.tabindex);
      }
      this.mediaMove = target;
      this.canvas.classList.toggle('cs-gallery-drag-active',Boolean(target));
      if (!target) return;
      target.tabindex = this.canvas.getAttribute('tabindex');
      target.button.setAttribute('aria-pressed','true');
      target.help.hidden = false;
      this.canvas.tabIndex = 0;
      this.canvas.focus();
    }

    startMediaMove(event) {
      const target = this.mediaMove;
      if (!target || event.button!==0 || this.mediaDrag || this.app.isPlaying) return;
      const bounds = this.canvas.getBoundingClientRect();
      this.mediaDrag = {target,pointerId:event.pointerId,bounds,startX:event.clientX,startY:event.clientY,
        before:[target.node.x,target.node.y]};
      this.canvas.setPointerCapture(event.pointerId);
      event.preventDefault();
    }

    boundedMediaPosition(value) {
      return Math.max(-20,Math.min(20,Math.round(value*10)/10));
    }

    previewMediaMove(event) {
      const drag = this.mediaDrag;
      if (!drag || event.pointerId!==drag.pointerId) return;
      const [x,y] = drag.before;
      const {node} = drag.target;
      node.x = this.boundedMediaPosition(x+100*(event.clientX-drag.startX)/drag.bounds.width);
      node.y = this.boundedMediaPosition(y+100*(event.clientY-drag.startY)/drag.bounds.height);
      this.app.render();
    }

    finishMediaMove(event,commit) {
      const drag = this.mediaDrag;
      if (!drag || event.pointerId!==drag.pointerId) return;
      this.mediaDrag = null;
      const {node} = drag.target;
      const after = [node.x,node.y];
      [node.x,node.y] = drag.before;
      if (commit && drag.target.project===this.app.project) this.commitMediaPosition(drag.target,drag.before,after);
      else this.app.render();
    }

    keyMediaMove(event) {
      const target = this.mediaMove;
      if (!target || this.mediaDrag || this.app.isPlaying) return;
      if (event.key==='Escape') {
        event.preventDefault();
        this.setMediaMoveTarget(null);
        target.button.focus();
        return;
      }
      const delta = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
      if (!delta) return;
      event.preventDefault();
      const before = [target.node.x,target.node.y];
      this.commitMediaPosition(target,before,before.map((value,index)=>this.boundedMediaPosition(value+delta[index])));
    }

    commitMediaPosition(target,before,after) {
      if (after.every((value,index)=>value===before[index])) return;
      const apply = ([x,y])=>{
        target.node.x = x;
        target.node.y = y;
        target.updateControls();
      };
      if (this.app.commands) this.app.commands.execute({
        name:'MOVE_GALLERY_MEDIA',execute:()=>apply(after),undo:()=>apply(before)
      });
      else apply(after);
      this.app.render();
    }

    tr(key) {
      return copy[key]?.[this.locale] || key;
    }

    name(key) {
      const match = /^(.*?)([0-9])$/.exec(key);
      return match ? this.tr(match[1]) + ' ' + (Number(match[2]) + 1) : this.tr(key);
    }

    label(text, input) {
      const label = make('label', 'cs-gallery-field', text);
      label.append(input);
      return label;
    }

    syncReducedMotion() {
      const reduced = this.host?.querySelector('[data-diagram-reduced-motion]');
      if (reduced) reduced.checked = this.app.motionEditor.reduced;
    }

    open(launcher) {
      this.launcher = launcher;
      if (!this.dialog) this.build();
      const galleryActive = this.app.project.visualDirection === 'shot-gallery';
      this.target.options[0].disabled = galleryActive;
      this.target.value = galleryActive ? 'append' : 'sequence';
      this.dialog.showModal();
      this.search.focus();
      this.results();
    }

    build() {
      const dialog = this.dialog = make('dialog', 'cs-shot-gallery');
      const heading = make('h2', '', this.tr('open'));
      heading.id = 'cs-shot-gallery-title';
      dialog.setAttribute('aria-labelledby', heading.id);
      dialog.addEventListener('close', () => {
        if (!this.committed) this.launcher?.focus();
        this.committed = false;
      });
      const close = make('button', 'cs-btn', this.tr('close'));
      close.type = 'button';
      close.addEventListener('click', () => dialog.close());
      const header = make('header', 'cs-gallery-heading');
      header.append(heading, close);
      this.search = make('input', 'cs-input');
      this.search.type = 'search';
      this.search.id = 'cs-gallery-search';
      this.purpose = make('select', 'cs-select');
      this.purpose.id = 'cs-gallery-purpose';
      for (const key of ['all', ...new Set(registry.entries.map(entry => entry.purpose))]) this.purpose.add(new Option(this.tr(key), key));
      this.target = make('select', 'cs-select');
      this.target.id = 'cs-gallery-target';
      this.target.setAttribute('aria-label', this.tr('target'));
      this.target.add(new Option(this.tr('newSequence'), 'sequence'));
      this.target.add(new Option(this.tr('append'), 'append'));
      const controls = make('div', 'cs-gallery-controls');
      controls.append(this.label(this.tr('search'), this.search), this.label(this.tr('purpose'), this.purpose), this.target);
      this.status = make('p', 'cs-gallery-status');
      this.status.setAttribute('role', 'status');
      this.list = make('div', 'cs-gallery-grid');
      this.observer = new IntersectionObserver(items => {
        for (const item of items) {
          if (!item.isIntersecting) continue;
          this.thumbnail(item.target, item.target.dataset.shot);
          this.observer.unobserve(item.target);
        }
      }, { root: dialog });
      dialog.append(header, controls, make('p', 'cs-gallery-guidance', this.tr('guidance')), this.status, this.list);
      this.search.addEventListener('input', () => this.results());
      this.purpose.addEventListener('change', () => this.results());
      this.list.addEventListener('keydown', event => {
        const buttons = Array.from(this.list.querySelectorAll('button'));
        const index = buttons.indexOf(event.target);
        if (index < 0 || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: buttons.length - 1 }[event.key];
        buttons[Math.max(0, Math.min(buttons.length - 1, next))].focus();
      });
      document.body.append(dialog);
    }

    description(entry) {
      return entry.translations[this.locale - 1]?.[0] || entry.description;
    }

    defaults(entry) {
      return { ...entry.defaults, ...entry.translations[this.locale - 1]?.[1] };
    }

    results() {
      const searchText = value => value.normalize('NFD').replace(/\p{Mark}/gu, '').toLocaleLowerCase().trim();
      const query = searchText(this.search.value);
      const purpose = this.purpose.value;
      const entries = registry.entries.filter(entry => (purpose === 'all' || entry.purpose === purpose) &&
        searchText([entry.id, ...entry.names, this.description(entry), this.tr(entry.purpose), ...Object.values(this.defaults(entry))].join(' ')).includes(query));
      this.observer.disconnect();
      this.list.replaceChildren();
      this.status.textContent = entries.length ? entries.length + ' ' + this.tr('count') : this.tr('empty');
      for (const entry of entries) {
        const button = make('button', 'cs-gallery-card');
        button.type = 'button';
        button.dataset.intent = entry.id;
        const canvas = make('canvas', 'cs-gallery-thumbnail');
        canvas.width = 256;
        canvas.height = 144;
        canvas.dataset.shot = entry.id;
        canvas.setAttribute('aria-hidden', 'true');
        button.append(canvas, make('strong', '', entry.names[this.locale]), make('span', '', this.tr(entry.purpose)));
        button.title = this.description(entry);
        button.addEventListener('click', () => this.insert(entry));
        this.list.append(button);
        this.observer.observe(canvas);
      }
    }

    characterMotion(gallery) {
      return gallery.children.some(node => ['parrot', 'reaction'].includes(node.glyph))
        ? { version: 1, puppet: 'parrot', layers: [] } : undefined;
    }

    async thumbnail(canvas, intent) {
      const ctx = canvas.getContext('2d');
      if (!this.thumbnails.has(intent)) {
        const sample = make('canvas');
        sample.width = canvas.width;
        sample.height = canvas.height;
        const gallery = registry.create({ intent, content: this.defaults(registry.get(intent)) });
        const motion = this.characterMotion(gallery);
        if (motion) await root.StudioPuppet.prepare().catch(() => {});
        root.CreativeDirector.renderFrame(sample.getContext('2d'), {
          shots: [{ startFrame: 0, durationFrames: 150, customData: { gallery, motion } }]
        }, 75, 150, sample.width, sample.height);
        this.thumbnails.set(intent, sample);
      }
      ctx.drawImage(this.thumbnails.get(intent), 0, 0);
    }

    insert(entry) {
      const { app } = this;
      if (this.target.value === 'sequence') app.switchArtDirection('shot-gallery');
      const { width, height } = app.project.canvas;
      const durationFrames = Math.round(entry.holdSeconds * app.fps);
      const content = this.defaults(entry);
      const gallery = registry.create({ intent: entry.id, content, aspect: composition.aspectFor(width, height), durationFrames });
      app.project.shots ||= [];
      const shot = new root.ReferenceShot({
        id: 'shot-' + crypto.randomUUID(), title: entry.names[this.locale], purpose: entry.purpose,
        headline: content.title, subhead: content.caption, durationFrames,
        artDirection: 'shot-gallery', customData: { gallery, motion: this.characterMotion(gallery) }
      });
      app.project.shots.push(shot);
      if (shot.customData.motion) app.prepareMotionAssets();
      app.retimeTransitions();
      app.updateShotSelectOptions();
      app.selectShot(app.project.shots.length - 1);
      this.committed = true;
      this.dialog.close();
      this.host.open = true;
      if (matchMedia('(max-width: 1024px)').matches) app.setMobileInspector(true);
      this.host.querySelector('summary')?.focus();
    }

    updateText(shot, node, value) {
      node.value = registry.clean(value, registry.limit(node.id));
      if (node.id === 'title') shot.headline = node.value;
      if (node.id === 'caption') shot.subhead = node.value;
      if (this.app.typographyEditor?.track === node.id) this.app.typographyEditor.sync();
    }

    phase08Diagram(shot,data){
      const app=this.app, details=make('details');
      details.dataset.phase08Diagram=''; details.append(make('summary','',this.tr('phase08Diagram')));
      const initialLabels=[
        ['Collect','Check','Convert','Review','Deliver'],
        ['Recopilar','Comprobar','Convertir','Revisar','Entregar'],
        ['Indsaml','Kontrollér','Konvertér','Gennemgå','Levér']
      ][this.locale];
      const createModel=()=>({version:1,type:'process',direction:'horizontal',style:'cards',overviewFocus:true,
        nodes:initialLabels.map((label,index)=>({id:'step-'+(index+1),label,role:index===0?'source':index===4?'result':'step'})),
        edges:[1,2,3,4].map(index=>({id:'edge-'+index,from:'step-'+index,to:'step-'+(index+1),route:'orthogonal'})),
        revealOrder:['step-1','edge-1','step-2','edge-2','step-3','edge-3','step-4','edge-4','step-5'],
        accessibilityDescription:['Five-step process diagram.','Diagrama de proceso de cinco pasos.','Procesdiagram med fem trin.'][this.locale]});
      if(!data.diagram){const enable=make('button','cs-btn',this.tr('phase08Diagram'));enable.type='button';enable.addEventListener('click',()=>{data.diagram=createModel();delete data.chart;this.host.replaceChildren();this.sync();app.render();});details.append(enable);return details;}
      const model=data.diagram;
      const select=(values,value,onChange)=>{const field=make('select','cs-select');values.forEach(item=>field.add(new Option(copy['option.'+item]?.[this.locale]??item,item)));field.value=value;field.addEventListener('change',()=>onChange(field.value));return field;};
      details.append(this.label(this.tr('diagramType'),select(root.StudioDiagramLayout.TYPES,model.type,value=>{model.type=value;app.render();})),
        this.label(this.tr('diagramDirection'),select(root.StudioDiagramLayout.DIRECTIONS,model.direction,value=>{model.direction=value;app.render();})),
        this.label(this.tr('diagramStyle'),select(['cards','minimal','technical'],model.style,value=>{model.style=value;app.render();})));
      const refresh=()=>{
        this.host.replaceChildren();
        this.sync();
        const rebuilt=this.host.querySelector('[data-phase08-diagram]');
        if (rebuilt) rebuilt.open=true;
        app.render();
      };
      const focus=make('input');focus.type='checkbox';focus.checked=model.overviewFocus!==false;
      focus.addEventListener('change',()=>{model.overviewFocus=focus.checked;app.render();});
      details.append(this.label(this.tr('overviewFocus'),focus));
      const groups=make('input','cs-input');
      groups.value=(model.groups||[]).map(group=>group.label).join(', ');
      groups.addEventListener('change',()=>{
        const names=groups.value.split(',').map(name=>name.trim().slice(0,96)).filter(Boolean).slice(0,8);
        const used=new Set([...model.nodes,...model.edges,...(model.groups||[])].map(item=>item.id));
        model.groups=names.map(name=>{
          const existing=model.groups?.find(group=>group.label===name);
          if (existing&&names.indexOf(name)===names.lastIndexOf(name)) return existing;
          let index=1;while(used.has('group-'+index)) index++;
          const id='group-'+index;used.add(id);return {id,label:name};
        });
        model.nodes.forEach(node=>{if(!model.groups.some(group=>group.id===node.group)) delete node.group;});
        refresh();
      });
      details.append(this.label(this.tr('diagramGroups'),groups));
      const rows=make('div','cs-phase08-rows');
      const endpointOptions=new Map(model.nodes.map(node=>[node.id,[]]));
      const nodeOptionLabel=(node,index)=>`${index+1}. ${node.label || node.id}`;
      const refreshReveal=()=>{model.revealOrder=model.nodes.flatMap(node=>[node.id,...model.edges.filter(edge=>edge.to===node.id).map(edge=>edge.id)]);};
      model.nodes.forEach((node,index)=>{
        const row=make('div','cs-gallery-controls'); const input=make('input','cs-input');input.value=node.label;input.maxLength=96;
        input.addEventListener('input',()=>{
          node.label=input.value.slice(0,96);
          endpointOptions.get(node.id).forEach(option=>{option.textContent=nodeOptionLabel(node,index);});
          app.render();
        });
        const symbol=make('select','cs-select');symbol.add(new Option(this.tr('none'),''));
        root.StudioProceduralCatalog.entries.filter(entry=>entry.category==='education'||entry.category==='business').forEach(entry=>symbol.add(new Option(entry.label[this.locale],entry.id)));
        symbol.value=node.symbol||'';symbol.addEventListener('change',()=>{if(symbol.value)node.symbol=symbol.value;else delete node.symbol;app.render();});
        const up=make('button','cs-btn','↑');up.type='button';up.title=this.tr('moveUp');up.disabled=index===0;up.addEventListener('click',()=>{[model.nodes[index-1],model.nodes[index]]=[model.nodes[index],model.nodes[index-1]];refreshReveal();this.host.replaceChildren();this.sync();app.render();});
        const down=make('button','cs-btn','↓');down.type='button';down.title=this.tr('moveDown');down.disabled=index===model.nodes.length-1;down.addEventListener('click',()=>{[model.nodes[index+1],model.nodes[index]]=[model.nodes[index],model.nodes[index+1]];refreshReveal();this.host.replaceChildren();this.sync();app.render();});
        const remove=make('button','cs-btn','×');remove.type='button';remove.title=this.tr('removeNode');remove.disabled=model.nodes.length<=2;remove.addEventListener('click',()=>{model.nodes.splice(index,1);model.edges=model.edges.filter(edge=>edge.from!==node.id&&edge.to!==node.id);refreshReveal();this.host.replaceChildren();this.sync();app.render();});
        const position=index+1;
        for (const button of [up,down,remove]) button.setAttribute('aria-label',button.title+' '+position);
        symbol.setAttribute('aria-label',this.tr('visual')+' '+position);
        row.append(this.label(this.tr('stepLabel')+' '+position,input),symbol,up,down,remove);
        if (model.groups?.length) {
          const group=select(['',...model.groups.map(item=>item.id)],node.group||'',value=>{
            if(value) node.group=value; else delete node.group;
            app.render();
          });
          group.options[0].text=this.tr('none');
          model.groups.forEach((item,i)=>{group.options[i+1].text=item.label;});
          row.append(this.label(this.tr('diagramGroup'),group));
        }
        rows.append(row);
      });
      details.append(rows);
      const add=make('button','cs-btn',this.tr('addNode'));add.type='button';add.disabled=model.nodes.length>=root.StudioDiagramLayout.LIMITS.nodes;add.addEventListener('click',()=>{let n=1;while([...model.nodes,...model.edges,...(model.groups||[])].some(node=>node.id==='step-'+n))n++;const previous=model.nodes.at(-1);const node={id:'step-'+n,label:this.tr('newStep'),role:'step'};model.nodes.push(node);if(previous&&model.edges.length<root.StudioDiagramLayout.LIMITS.edges)model.edges.push({id:'edge-'+crypto.randomUUID().slice(0,8),from:previous.id,to:node.id,route:'orthogonal'});refreshReveal();this.host.replaceChildren();this.sync();app.render();});
      details.append(add);
      const relationships=make('div','cs-phase08-relationships');
      const endpoint=(ids,value,onChange)=>{
        const field=select(ids,value,onChange);
        model.nodes.forEach((node,index)=>{
          const option=field.options[index];
          option.textContent=nodeOptionLabel(node,index);
          endpointOptions.get(node.id).push(option);
        });
        return field;
      };
      model.edges.forEach((edge,index)=>{const row=make('div','cs-gallery-controls');const ids=model.nodes.map(node=>node.id);
        row.append(this.label(this.tr('edgeFrom'),endpoint(ids,edge.from,value=>{edge.from=value;app.render();})),
          this.label(this.tr('edgeTo'),endpoint(ids,edge.to,value=>{edge.to=value;app.render();})));
        const diagram=root.StudioDiagramLayout;
        row.append(this.label(this.tr('edgeRoute'),select(diagram.ROUTES,edge.route||'auto',value=>{edge.route=value;app.render();})));
        for (const [key,title] of [['fromAnchor','startAnchor'],['toAnchor','endAnchor']]) {
          row.append(this.label(this.tr(title),select(['auto',...diagram.ANCHORS],edge[key]||'auto',value=>{
            if(value==='auto') delete edge[key]; else edge[key]=value;
            app.render();
          })));
        }
        const remove=make('button','cs-btn','×');remove.type='button';remove.title=this.tr('removeRelationship')+' '+(index+1);remove.setAttribute('aria-label',remove.title);remove.addEventListener('click',()=>{model.edges.splice(index,1);refreshReveal();this.host.replaceChildren();this.sync();app.render();});row.append(remove);relationships.append(row);});
      details.append(relationships);
      const addEdge=make('button','cs-btn',this.tr('addRelationship'));addEdge.type='button';addEdge.disabled=model.edges.length>=root.StudioDiagramLayout.LIMITS.edges;addEdge.addEventListener('click',()=>{model.edges.push({id:'edge-'+crypto.randomUUID().slice(0,8),from:model.nodes[0].id,to:model.nodes.at(-1).id,route:'orthogonal'});refreshReveal();this.host.replaceChildren();this.sync();app.render();});details.append(addEdge);
      if (app.motionEditor) {
        const reduced = make('input');
        reduced.type = 'checkbox';
        reduced.dataset.diagramReducedMotion = '';
        reduced.checked = app.motionEditor.reduced;
        reduced.addEventListener('change',()=>app.motionEditor.setReduced(reduced.checked));
        details.append(this.label(this.tr('reducedPreview'),reduced));
      }
      const feedback=make('p','cs-gallery-status');feedback.setAttribute('role','status');
      const validate=()=>{
        const errors=root.StudioDiagramLayout.validation(model);
        feedback.textContent=errors.length?errors.map(code=>this.tr(code)).join(' · '):this.tr('validationOk');
      };
      details.addEventListener('input',validate);
      details.addEventListener('change',validate);
      validate();
      const checkLayout=make('button','cs-btn',['Check diagram layout','Comprobar el diseño','Kontrollér diagramlayout'][this.locale]);
      const findings=make('ul');
      findings.hidden=true;
      const resetFindings=()=>{findings.replaceChildren();findings.hidden=true;};
      let scan=0;
      const cancelScan=()=>{scan++;checkLayout.removeAttribute('aria-disabled');resetFindings();};
      details.addEventListener('input',cancelScan);
      details.addEventListener('change',cancelScan);
      checkLayout.type='button';
      checkLayout.addEventListener('click',async()=>{
        if (checkLayout.hasAttribute('aria-disabled')) return;
        const {width,height}=app.project.canvas;
        const frames=shot.durationFrames;
        const result=root.StudioDiagramLayout.toScene(model,width/height,frames);
        if (!result.ok) {validate();return;}
        const revision=++scan;
        resetFindings();
        checkLayout.setAttribute('aria-disabled','true');
        feedback.textContent=[
          'Checking diagram throughout the shot…',
          'Comprobando el diagrama durante toda la toma…',
          'Kontrollerer diagrammet gennem hele scenen…'
        ][this.locale];
        const stillCurrent=()=>revision===scan&&details.isConnected&&app.project.canvas.width===width&&
          app.project.canvas.height===height&&shot.durationFrames===frames;
        const pause=()=>new Promise(resolve=>setTimeout(resolve,0));
        await pause();
        if (!stillCurrent()) {if(revision===scan) {cancelScan();validate();}return;}
        const renderer=root.StudioSceneActions;
        const box=renderer.stageBox(width,height,result.scene);
        const ids=new Map([...model.nodes,...(model.groups??[])].map(node=>[node.id,node.label]));
        const pairs=new Map();
        let sliceStart=performance.now();
        for (const {frame,warnings} of renderer.timelineDiagnostics(result.scene,box,frames,height*.85)) {
          for (const warning of warnings) {
            const signature=JSON.stringify(warning);
            if (!pairs.has(signature)) pairs.set(signature,{warning,frame});
          }
          if (performance.now()-sliceStart>=12) {
            await pause();
            if (!stillCurrent()) {if(revision===scan) {cancelScan();validate();}return;}
            sliceStart=performance.now();
          }
        }
        const help=[
          'Diagram issues detected. Try another route or anchor, shorten labels, or split the diagram.',
          'Se detectaron problemas en el diagrama. Cambia las rutas o los anclajes, acorta las etiquetas o divide el diagrama.',
          'Der er problemer med diagrammet. Prøv en anden rute eller et andet anker, forkort etiketterne, eller opdel diagrammet.'
        ][this.locale];
        const labels=renderer.labelReadability(result.scene,box,document.createElement('canvas').getContext('2d'));
        const frameLabel=['Frame','Fotograma','Billede'][this.locale];
        const readability=['Label readability','Legibilidad de etiquetas','Etiketlæsbarhed'][this.locale];
        const warningTypes={
          collision:['Overlap','Solapamiento','Overlap'],
          unroutable:['No visible route','Sin ruta visible','Ingen synlig rute'],
          calloutOverflow:['No clear callout position','Sin espacio para la anotación','Ingen ledig plads til markeringen'],
          contact:['Unreachable contact','Contacto fuera de alcance','Kontakt uden for rækkevidde']
        };
        const describeRole=role=>{
          if (ids.has(role)) return ids.get(role);
          const relation=role.match(/^([a-z0-9-]+) → ([a-z0-9-]+)( \(#\d+\))?$/);
          if (!relation) return role;
          const [,from,to,number='']=relation;
          return (ids.get(from)??from)+' → '+(ids.get(to)??to)+number;
        };
        for (const {warning,frame} of pairs.values()) {
          const roles=warning.roles.map(describeRole).join(' / ');
          findings.append(make('li','',frameLabel+' '+(frame+1)+' · '+warningTypes[warning.type][this.locale]+' · '+roles));
        }
        for (const label of labels) findings.append(make('li','',readability+' · '+label));
        findings.hidden=!findings.childElementCount;
        checkLayout.removeAttribute('aria-disabled');
        feedback.textContent=findings.childElementCount?help:[
          'No layout issues detected throughout the shot at this aspect.',
          'No se detectaron problemas de diseño durante la toma para este formato.',
          'Ingen layoutproblemer fundet gennem scenen ved dette format.'
        ][this.locale];
      });
      details.append(checkLayout,feedback,findings);
      return details;
    }

    phase08Chart(shot,data){
      const app=this.app,details=make('details');details.dataset.phase08Chart='';details.append(make('summary','',this.tr('phase08Chart')));
      if(!data.chart){const enable=make('button','cs-btn',this.tr('phase08Chart'));enable.type='button';enable.addEventListener('click',()=>{data.chart={version:1,type:'bar',title:'Monthly generation',categories:['Jan','Feb','Mar','Apr'],series:[{id:'generation',label:'Generation',values:[120,168,214,246],pattern:'solid'}],units:'kWh',range:{min:0,max:300},source:{label:'Illustrative dataset',classification:'illustrative'},style:'columns',reveal:'category'};delete data.diagram;this.host.replaceChildren();this.sync();app.render();});details.append(enable);return details;}
      const model=data.chart;
      const field=(key,value,handler,type='text')=>{const input=make('input','cs-input');input.type=type;input.value=value;input.addEventListener('input',()=>handler(input.value));details.append(this.label(this.tr(key),input));return input;};
      const select=(key,values,value,handler)=>{const input=make('select','cs-select');values.forEach(([label,value])=>input.add(new Option(['documented','illustrative'].includes(value)?label:this.tr('option.'+value),value)));input.value=value;input.addEventListener('change',()=>handler(input.value));details.append(this.label(this.tr(key),input));};
      field('chartTitle',model.title,value=>{model.title=value;app.render();});
      select('axisType',[['Category','category'],['Numeric','numeric']],model.axisType||'category',value=>{
        model.axisType=value;
        model.categories=model.categories.map((item,index)=>value==='numeric'?(Number.isFinite(Number(item))?Number(item):index+1):String(item));
        this.host.replaceChildren();this.sync();
        this.host.querySelector('[data-phase08-chart]').open=true;
        app.render();
      });
      field('categories',model.categories.join(', '),value=>{const next=value.split(',').map(v=>v.trim()).filter(Boolean).map(v=>model.axisType==='numeric'?Number(v):v);if(next.length>=2&&next.length<=60){model.categories=next;model.series.forEach(series=>{series.values=next.map((_,i)=>series.values[i]??null);});app.render();}});
      field('unit',model.units,value=>{model.units=value;app.render();});field('rangeMin',model.range.min,value=>{model.range.min=Number(value);app.render();},'number');field('rangeMax',model.range.max,value=>{model.range.max=Number(value);app.render();},'number');
      select('chartStyle',[['Bar','bar'],['Line','line'],['Area','area']],model.type,value=>{model.type=value;model.style=value==='bar'?'columns':value==='line'?'lines':'soft-area';app.render();});
      field('baselineReason',model.range.justification||'',value=>{if(value.trim())model.range.justification=value;else delete model.range.justification;app.render();});
      select('chartReveal',[['Category','category'],['Series','series'],['All','all']],model.reveal||'all',value=>{model.reveal=value;app.render();});
      model.series.forEach((series,index)=>{
        field('seriesLabel',series.label,value=>{series.label=value;app.render();});
        select('seriesPattern',root.StudioChartComponents.PATTERNS.map(pattern=>[pattern,pattern]),series.pattern||root.StudioChartComponents.PATTERNS[index],value=>{series.pattern=value;app.render();});
        field('values',series.values.map(value=>value===null?'':value).join(', '),value=>{const parts=value.split(',');if(parts.length===model.categories.length){series.values=parts.map(part=>part.trim()===''?null:Number(part));app.render();}});
        if(model.series.length>1){const remove=make('button','cs-btn',this.tr('removeSeries'));remove.type='button';remove.addEventListener('click',()=>{model.series.splice(index,1);this.host.replaceChildren();this.sync();app.render();});details.append(remove);}});
      const add=make('button','cs-btn',this.tr('addSeries'));add.type='button';add.disabled=model.series.length>=6;add.addEventListener('click',()=>{let n=1;while(model.series.some(series=>series.id==='series-'+n))n++;model.series.push({id:'series-'+n,label:'Series '+n,values:model.categories.map(()=>0),pattern:root.StudioChartComponents.PATTERNS[model.series.length]});this.host.replaceChildren();this.sync();app.render();});details.append(add);
      field('sourceLabel',model.source.label,value=>{model.source.label=value;app.render();});
      select('sourceClass',[[this.tr('documented'),'documented'],[this.tr('illustrative'),'illustrative']],model.source.classification,value=>{model.source.classification=value;app.render();});
      field('sourceUrlP8',model.source.url||'',value=>{if(value)model.source.url=value;else delete model.source.url;app.render();},'url');field('retrievalDate',model.source.retrievalDate||'',value=>{if(value)model.source.retrievalDate=value;else delete model.source.retrievalDate;app.render();},'date');field('licenseP8',model.source.license||'',value=>{if(value)model.source.license=value;else delete model.source.license;app.render();});
      field('chartDescription',model.accessibilityDescription||'',value=>{
        if (value.trim()) model.accessibilityDescription=value;
        else delete model.accessibilityDescription;
        app.render();
      }).maxLength=400;
      const feedback=make('p','cs-gallery-status');feedback.setAttribute('role','status');
      const dataDescription=make('details');
      dataDescription.append(make('summary','',['Chart data and source','Datos y fuente','Diagramdata og kilde'][this.locale]));
      const chartMeta=make('p');
      const chartDescription=make('p');
      const observations=make('table');
      const observationRegion=make('div','cs-chart-observations');
      observationRegion.tabIndex=0;
      observationRegion.setAttribute('role','region');
      observationRegion.setAttribute('aria-label',['Chart observations','Observaciones del gráfico','Diagramobservationer'][this.locale]);
      observationRegion.append(observations);
      dataDescription.append(chartMeta,chartDescription,observationRegion);
      const validate=()=>{
        const geometry=root.StudioChartComponents.geometry(model);
        feedback.textContent=geometry.ok?this.tr('validationOk'):geometry.errors.map(code=>this.tr(code)).join(' · ');
        observations.replaceChildren();
        chartMeta.textContent='';
        chartDescription.textContent='';
        observationRegion.hidden=!geometry.ok;
        if (!geometry.ok) return;
        observations.createCaption().textContent=model.title;
        chartDescription.textContent=model.accessibilityDescription||'';
        const rangeLabel=['Axis range','Rango del eje','Akseinterval'][this.locale];
        chartMeta.textContent=[model.units,rangeLabel+': '+model.range.min+' → '+model.range.max,
          this.tr(model.source.classification),model.source.label,model.source.url,
          model.source.retrievalDate,model.source.license,
          model.range.justification&&this.tr('baselineReason')+': '+model.range.justification].filter(Boolean).join(' · ');
        const header=observations.createTHead().insertRow();
        for (const value of [this.tr('categories'),...model.series.map(series=>series.label)]) {
          const cell=make('th','',value);cell.scope='col';header.append(cell);
        }
        const body=observations.createTBody();
        model.categories.forEach((category,index)=>{
          const row=body.insertRow();
          const cell=make('th','',String(category));cell.scope='row';row.append(cell);
          for (const series of model.series) row.insertCell().textContent=
            series.values[index]===null?['Missing','Ausente','Mangler'][this.locale]:String(series.values[index]);
        });
      };
      details.addEventListener('input',validate);
      details.addEventListener('change',validate);
      validate();
      details.append(feedback,dataDescription);
      return details;
    }

    sync() {
      const { app } = this;
      const shot = app.project.shots?.[app.activeShotIndex];
      const data = composition.dataFor(shot);
      if (this.mediaMove && (this.mediaMove.project!==app.project || this.mediaMove.data!==data)) {
        this.setMediaMoveTarget(null);
      }

      const previous = this.host.dataset.active;
      this.host.dataset.active = shot?.id || '';
      this.host.hidden = !shot?.customData?.gallery;
      if (this.host.hidden) {
        this.host.replaceChildren();
        return;
      }
      if (previous !== this.host.dataset.active) this.host.replaceChildren();
      if (!data) {
        this.host.replaceChildren(make('summary', '', this.tr('edit')), make('p', '', this.tr('unknown')));
        return;
      }
      if (this.host.childElementCount) return;
      this.host.append(make('summary', '', this.tr('edit')));
      const aspect = make('select', 'cs-select');
      for (const ratio of Object.keys(formats)) aspect.add(new Option(ratio, ratio));
      aspect.value = composition.aspectFor(app.project.canvas.width, app.project.canvas.height);
      aspect.addEventListener('change', () => {
        const [width, height] = formats[aspect.value];
        Object.assign(app.project.canvas, { width, height });
        app.render();
      });
      this.host.append(this.label(this.tr('aspect'), aspect));
      const accent = make('input');
      accent.type = 'color';
      accent.value = data.palette.accent;
      accent.addEventListener('input', () => {
        data.palette.accent = accent.value;
        app.render();
      });
      this.host.append(this.label(this.tr('accent'), accent));
      const direction = make('select', 'cs-select');
      const localeIndex = { en:0, es:1, da:2 }[app.locale] ?? ({ en:0, es:1, da:2 }[document.documentElement.lang] || 0);
      direction.add(new Option(['Existing layout','Diseño original','Oprindeligt layout'][localeIndex], ''));
      for (const [id, profile] of Object.entries(registry.directions)) {
        direction.add(new Option(profile.names[localeIndex], id));
      }
      direction.value = data.direction || '';
      direction.dataset.galleryDirection = '';
      direction.addEventListener('change', () => {
        if (direction.value) {
          data.direction = direction.value;
          data.palette = registry.directionPalette(direction.value);
        } else {
          delete data.direction;
          data.palette = registry.create({ intent: data.intent }).palette;
        }
        accent.value = data.palette.accent;
        app.render();
      });
      this.host.append(this.label(['Art direction','Dirección de arte','Visuel stil'][localeIndex], direction));
      this.host.append(this.phase08Diagram(shot,data),this.phase08Chart(shot,data));
      if (data.intent === 'product') {
        const observed = make('select', 'cs-select');
        observed.dataset.observedFormat = '';
        observed.add(new Option(['Unspecified','Sin indicar','Ikke angivet'][localeIndex], ''));
        for (const format of registry.formats) observed.add(new Option(format, format));
        observed.value = data.observedFormat || '';
        observed.addEventListener('change', () => {
          if (observed.value) data.observedFormat = observed.value;
          else delete data.observedFormat;
          app.render();
        });
        this.host.append(this.label(['Format visible in the media','Formato visible en el medio','Synligt format i mediet'][localeIndex], observed));
      }
      const actions = make('details');
      actions.append(make('summary', '', ['Scene actions', 'Acciones de escena', 'Scenehandlinger'][localeIndex]));
      const contract = make('textarea', 'cs-input');
      contract.rows = 8;
      contract.maxLength = 48000;
      contract.dataset.sceneActions = '';
      contract.value = data.sceneActions ? JSON.stringify(data.sceneActions, null, 2) : '';
      actions.append(this.label(['Editable scene JSON','JSON editable de escena','Redigerbar scene-JSON'][localeIndex], contract));
      const template = make('button','cs-btn',['Load example','Cargar ejemplo','Indlæs eksempel'][localeIndex]);
      template.type = 'button';
      template.addEventListener('click',()=>{
        contract.value = JSON.stringify({
          version:1, objective:'Show a change', intent:'Compare states', replaceVisual:true,
          objects:[{id:'source',kind:'card',x:.27,y:.5,w:.28,h:.17,label:'A'},
            {id:'target',kind:'card',x:.73,y:.5,w:.28,h:.17,label:'B',keys:[{frame:0,opacity:.35},{frame:30,opacity:1}]}],
          links:[{from:'source',to:'target',start:5,end:30,fromAnchor:'right',toAnchor:'left'}]
        },null,2);
      });
      const apply = make('button','cs-btn',['Apply scene actions','Aplicar acciones','Anvend handlinger'][localeIndex]);
      apply.type = 'button';
      apply.dataset.applySceneActions = '';
      const feedback = make('p');
      feedback.setAttribute('role','status');
      apply.addEventListener('click',()=>{
        try {
          const next = contract.value.trim() ? JSON.parse(contract.value) : undefined;
          const slots = data.children.filter(node=>node.type==='media').map(node=>node.id);
          if (next !== undefined && !root.StudioSceneActions.validate(next, slots, shot.durationFrames)) throw new Error();
          if (next) data.sceneActions = next;
          else delete data.sceneActions;
          app.project.audioClips = (app.project.audioClips || []).filter(clip=>clip.shotId!==shot.id || clip.clipId!=='gallery-scene-tap');
          if (next?.cues?.length) {
            const length = .16;
            app.project.audioClips.push({
              clipId:'gallery-scene-tap', shotId:shot.id, startSample:0, offsetFrames:next.cues[0].frame,
              theme:'door-hit', volume:.55, durationSamples:Math.round(length*48000),
              pcmData:root.CreativeDirector.synthesizeAudibleAudio(length,'door-hit',48000)
            });
          }
          if (next?.objects.some(item=>item.kind==='actor')) app.prepareMotionAssets();
          app.retimeTransitions();
          app.updateMotionTimeline(app.totalFrames);
          app.render();
          feedback.textContent = ['Scene actions applied.','Acciones aplicadas.','Scenehandlinger anvendt.'][localeIndex];
        } catch {
          feedback.textContent = ['Invalid scene contract. Verify object IDs, references, coordinates and timing.','Contrato inválido. Revisa los objetos, referencias, coordenadas y tiempos.','Ugyldig scenekontrakt. Kontrollér objekter, referencer, koordinater og timing.'][localeIndex];
        }
      });
      actions.append(template,apply,feedback);
      this.host.append(actions);
      this.warnings = make('p', 'cs-gallery-status');
      this.warnings.setAttribute('role', 'status');
      this.host.append(this.warnings);
      for (const node of data.children) {
        if (node.type === 'text') {
          const field = make('textarea', 'cs-input');
          field.rows = 2;
          field.dataset.field = node.id;
          field.maxLength = registry.limit(node.id);
          field.value = node.value;
          field.addEventListener('input', () => {
            this.updateText(shot, node, field.value);
            if (node.id === 'title') app.dom.shotHeadline.value = node.value;
            if (node.id === 'caption') app.dom.shotSubhead.value = node.value;
            app.updateShotsListUI();
            app.updateMotionTimeline(app.totalFrames);
            app.render();
          });
          this.host.append(this.label(this.name(node.id) + ' · ' + registry.limit(node.id), field));
        }
        if (node.type === 'media') this.media(node, data);
        if (node.type === 'shape') {
          const fill = make('input');
          fill.type = 'color';
          fill.value = node.fill || data.palette[node.color] || data.palette.accent;
          fill.addEventListener('input', () => {
            node.fill = fill.value;
            app.render();
          });
          this.host.append(this.label(this.tr('shapeFill') + ' · ' + this.name(node.id), fill));
        }
      }
      const audio = make('input');
      audio.type = 'checkbox';
      audio.checked = app.project.audioClips?.some(clip => clip.clipId === trackId) || false;
      audio.addEventListener('change', () => {
        app.project.audioClips = (app.project.audioClips || []).filter(clip => clip.clipId !== trackId);
        if (audio.checked) app.project.audioClips.push({ clipId: trackId, startSample: 0, durationSamples: 0, theme: 'saas', volume: .55 });
        app.syncLayoutSoundtrack();
        app.updateMotionTimeline(app.totalFrames);
      });
      this.host.append(this.label(this.tr('soundtrack'), audio));
      if (['reaction', 'freeze', 'reveal', 'shadow'].includes(data.intent)) this.cue(shot, data.intent);
      const remove = make('button', 'cs-btn', this.tr('remove'));
      remove.type = 'button';
      remove.disabled = app.project.shots.length < 2;
      remove.addEventListener('click', () => {
        const index = app.project.shots.indexOf(shot);
        if (index < 0 || app.project.shots.length < 2) return;
        for (const node of data.children) composition.clearImage(node);
        app.project.shots.splice(index, 1);
        app.project.audioClips = app.project.audioClips?.filter(clip => clip.shotId !== shot.id);
        app.project.transitions = app.project.transitions?.filter(join => join.from !== shot.id && join.to !== shot.id);
        app.retimeTransitions();
        app.updateShotSelectOptions();
        app.selectShot(Math.min(index, app.project.shots.length - 1));
      });
      this.host.append(remove);
    }

    afterRender(resolved) {
      if (!this.warnings || !resolved?.gallery) return;
      const notes = resolved.warnings.map(warning => {
        const kind = { text: 'overflow', timing: 'timeWarning', outside: 'geometryWarning', upscale: 'upscale', missing: 'missing', preparingMedia: 'preparingMedia', atlasGrid: 'gridError', formatMismatch: 'formatMismatch', contact:'contact', collision:'collision', calloutOverflow:'collision' }[warning.type];
        return kind ? this.tr(kind) + ' · ' + this.name(warning.roles[0]) : '';
      }).filter(Boolean);
      const message = [...new Set(notes)].join('. ');
      if (this.warnings.textContent !== message) this.warnings.textContent = message;
    }

    cue(shot, intent) {
      const { app } = this;
      const chirp = intent === 'reaction' || intent === 'freeze';
      const theme = chirp ? 'gallery-chirp' : 'gallery-reveal';
      const control = make('input');
      control.type = 'checkbox';
      control.checked = app.project.audioClips?.some(clip => clip.shotId === shot.id && clip.clipId === theme) || false;
      control.addEventListener('change', () => {
        app.project.audioClips = (app.project.audioClips || []).filter(clip => clip.shotId !== shot.id || clip.clipId !== theme);
        if (control.checked) {
          const length = chirp ? .37 : .68;
          app.project.audioClips.push({
            clipId: theme, shotId: shot.id, startSample: 0, offsetFrames: 0, theme,
            durationSamples: Math.round(length * 48000), volume: .72,
            pcmData: root.CreativeDirector.synthesizeAudibleAudio(length, theme, 48000)
          });
        }
        app.retimeTransitions();
        app.updateMotionTimeline(app.totalFrames);
      });
      this.host.append(this.label(this.tr(chirp ? 'chirp' : 'revealSound'), control));
    }

    media(node, data) {
      const { app } = this;
      const group = make('fieldset', 'cs-gallery-media');
      group.append(make('legend', '', this.name(node.id)));
      const input = make('input', 'cs-input');
      input.type = 'file';
      input.accept = 'image/png,image/jpeg,image/webp,image/svg+xml,video/mp4,video/webm,.gltf,.glb';
      input.dataset.slot = node.id;
      const restore = make('button', 'cs-btn', this.tr('fallback'));
      restore.type = 'button';
      const status = make('span');
      status.setAttribute('role', 'status');
      const stripMetadata = make('input');
      stripMetadata.type = 'checkbox';
      const rights = make('div');
      const atlasHost = make('div');
      const assetFor = () => app.project.assets?.find(asset => asset.id === node.assetId);
      const treatment = this.treatment(node,data);
      const modelStage = make('select', 'cs-input');
      const modelStages = {
        studio:['Three-quarter studio','Estudio de tres cuartos','Tre kvart profil'],
        frontal:['Front light','Luz frontal','Frontlys'],
        rim:['Side silhouette','Silueta lateral','Silhuet fra siden'],
        orbit:['Orbit camera','Cámara orbital','Kamera i bue'],
        push:['Slow camera push','Acercamiento lento','Langsom indkørsel']
      };
      for (const [id,labels] of Object.entries(modelStages)) modelStage.add(new Option(labels[this.locale],id));
      const stageLabel = ['3D framing and motion','Encuadre y movimiento 3D','3D-indramning og bevægelse'][this.locale];
      modelStage.setAttribute('aria-label',stageLabel);
      const stageControl = this.label(stageLabel,modelStage);
      stageControl.classList.add('cs-model-stage');
      const modelLight = make('select','cs-input');
      for (const [id,names] of [
        ['', ['Stage lighting','Iluminación de escena','Scenelys']],
        ['softbox', ['Soft studio light','Luz suave de estudio','Blødt studielys']],
        ['lowkey', ['Low-key light','Luz en clave baja','Dæmpet kontrastlys']],
        ['cel', ['Cel / Toon shading','Sombreado cel / toon','Cel- / tegneserieskygge']]
      ]) modelLight.add(new Option(names[this.locale],id));
      const lightLabel = ['3D lighting','Iluminación 3D','3D-lys'][this.locale];
      modelLight.setAttribute('aria-label',lightLabel);
      const lightControl = this.label(lightLabel,modelLight);
      lightControl.classList.add('cs-model-stage');
      const modelAction = make('select','cs-input');
      const actionLabel = ['Model action','Acción del modelo','Modelhandling'][this.locale];
      modelAction.setAttribute('aria-label',actionLabel);
      const actionControl = this.label(actionLabel,modelAction);
      const sceneControls = make('details');
      sceneControls.append(make('summary','',['Custom lighting and camera','Iluminación y cámara personalizadas',
        'Tilpasset lys og kamera'][this.locale]));
      const lightInputs = new Map();
      for (const [key,names] of [
        ['ambient',['Ambient light','Luz ambiental','Omgivelseslys']],
        ['key',['Key light','Luz principal','Hovedlys']],
        ['fill',['Fill light','Luz de relleno','Udfyldningslys']]
      ]) {
        const input = make('input','cs-input');
        Object.assign(input,{type:'number',min:'0',max:'4',step:'any'});
        lightInputs.set(key,input);
        sceneControls.append(this.label(names[this.locale],input));
      }
      const cameraTrack = make('textarea','cs-input');
      cameraTrack.rows = 3;
      cameraTrack.maxLength = 650;
      const sceneApply = make('button','cs-btn',['Apply lighting and camera','Aplicar iluminación y cámara',
        'Anvend lys og kamera'][this.locale]);
      sceneApply.type = 'button';
      sceneApply.addEventListener('click',()=>{
        const lighting = {};
        for (const [key,input] of lightInputs) {
          if (!input.reportValidity()) return;
          if (input.value!=='') lighting[key] = input.valueAsNumber;
        }
        const camera = cameraTrack.value.trim().split(/\r?\n/).filter(line=>line.trim()).map(line=>{
          const tokens = line.trim().split(/\s*\|\s*/);
          const [position,yaw,elevation,distance] = tokens.length===4 && tokens.every(token=>/^-?\d+(?:\.\d+)?$/.test(token))
            ? tokens.map(Number) : [];
          return {position,yaw,elevation,distance};
        });
        const scene = {...(Object.keys(lighting).length ? {lighting} : {}),...(camera.length ? {camera} : {})};
        if (!root.StudioModelPoster.validModelScene(scene)) {
          status.textContent = ['Use increasing camera positions from 0 to 100 and valid angle and distance values.',
            'Usa posiciones de cámara ascendentes de 0 a 100 y valores válidos de ángulo y distancia.',
            'Brug stigende kamerapositioner fra 0 til 100 og gyldige vinkel- og afstandsværdier.'][this.locale];
          return;
        }
        void restageModel(node.modelMaterialOverrides,scene);
      });
      sceneControls.append(this.label(['Camera path','Trayectoria de cámara','Kamerabane'][this.locale],cameraTrack),
        make('p','',['Each line is shot % | yaw ° | elevation ° | distance. Example: 0 | 30 | 15 | 1.5. Add 2–12 points. Blank controls use the preset.',
          'Cada línea es % de toma | giro ° | elevación ° | distancia. Ejemplo: 0 | 30 | 15 | 1.5. Añade 2–12 puntos. Vacío usa el ajuste predefinido.',
          'Hver linje er scene % | drejning ° | højde ° | afstand. Eksempel: 0 | 30 | 15 | 1.5. Tilføj 2–12 punkter. Tomme felter bruger forvalget.'][this.locale]),
        sceneApply);
      const material = make('select','cs-input');
      const materialColor = make('input','cs-input');
      materialColor.type = 'color';
      const materialFinish = make('input','cs-input');
      Object.assign(materialFinish,{type:'number',min:'0',max:'1',step:'any'});
      const editableMaterials = make('fieldset');
      const colorControl = this.label(['Material base colour','Color base del material','Materialets grundfarve'][this.locale],materialColor);
      const finishControl = this.label(['Material roughness','Rugosidad del material','Materialets ruhed'][this.locale],materialFinish);
      const syncMaterial = () => {
        const index = Number(material.value);
        const source = composition.modelMaterials(node).find(item=>item.index===index);
        const override = node.modelMaterialOverrides?.find(item=>item.index===index);
        colorControl.hidden = !source?.color;
        finishControl.hidden = source?.roughness===undefined;
        materialColor.value = override?.color ?? source?.color ?? '#000000';
        materialFinish.value = override?.roughness ?? '';
      };
      material.addEventListener('change',syncMaterial);
      const setMaterial = (key,value) => {
        const index = Number(material.value);
        const overrides = (node.modelMaterialOverrides ?? []).filter(item=>item.index!==index);
        if (key) {
          const next = {...node.modelMaterialOverrides?.find(item=>item.index===index),index};
          if (value===undefined) delete next[key];
          else next[key] = value;
          if (Object.keys(next).length>1) overrides.push(next);
        }
        void restageModel(overrides);
      };
      const resetMaterial = make('button','cs-btn',['Use source material','Usar material de origen','Brug oprindeligt materiale'][this.locale]);
      resetMaterial.type = 'button';
      resetMaterial.addEventListener('click',()=>setMaterial());
      materialColor.addEventListener('change',()=>setMaterial('color',materialColor.value));
      materialFinish.addEventListener('change',()=>{
        if (materialFinish.reportValidity()) setMaterial('roughness',materialFinish.value==='' ? undefined : materialFinish.valueAsNumber);
      });
      editableMaterials.append(make('legend','',['Materials','Materiales','Materialer'][this.locale]),
        this.label(['Model material','Material del modelo','Modelmateriale'][this.locale],material),colorControl,finishControl,resetMaterial);
      const roughness = make('input','cs-input');
      Object.assign(roughness,{type:'number',min:'0',max:'1',step:'any'});
      const materialControl = this.label(['3D roughness (blank uses model)','Rugosidad 3D (vacío usa el modelo)',
        '3D-ruhed (tom bruger modellens værdi)'][this.locale],roughness);
      materialControl.classList.add('cs-model-stage');
      const sourceStart = make('input','cs-input');
      Object.assign(sourceStart,{type:'number',min:'0',step:'1',required:true});
      sourceStart.dataset.footageStart = node.id;
      const sourceControl = this.label(['Footage source start (frames)','Inicio del vídeo fuente (fotogramas)',
        'Start i kildevideo (billeder)'][this.locale],sourceStart);
      const syncSource = () => {
        const duration = composition.footageDuration(node);
        sourceControl.hidden = !Number.isFinite(duration);
        sourceStart.value = node.sourceStartFrame ?? 0;
        if (sourceControl.hidden) return;
        const shot = app.project.shots.find(item=>composition.dataFor(item)===data);
        const max = Math.max(0,Math.floor(duration*app.fps+.0001)-(shot?.durationFrames ?? 0));
        sourceStart.max = String(Math.min(180000, Math.max(max,node.sourceStartFrame ?? 0)));
      };
      sourceStart.addEventListener('focus',syncSource);
      sourceStart.addEventListener('change',()=>{
        if (!sourceStart.reportValidity()) return;
        const assetId = node.assetId;
        const before = node.sourceStartFrame ?? 0;
        const after = sourceStart.valueAsNumber;
        if (before===after) return;
        const apply = value => {
          if (node.assetId!==assetId) return;
          if (value) node.sourceStartFrame = value;
          else delete node.sourceStartFrame;
          syncSource();
          if (composition.dataFor(app.project.shots[app.activeShotIndex])===data) {
            const active = this.host.querySelector(`[data-footage-start="${node.id}"]`);
            if (active) active.value = value;
          }
        };
        if (app.commands) app.commands.execute({
          name:'SLIP_FOOTAGE',execute:()=>apply(after),undo:()=>apply(before)
        });
        else apply(after);
        app.render();
      });
      const refresh = () => {
        treatment.syncTreatment();
        syncSource();
        const asset = assetFor();
        stageControl.hidden = !asset?.mimeType?.startsWith('model/');
        lightControl.hidden = materialControl.hidden = stageControl.hidden;
        roughness.value = node.modelRoughness ?? '';
        sceneControls.hidden = stageControl.hidden;
        for (const [key,input] of lightInputs) input.value = node.modelScene?.lighting?.[key] ?? '';
        cameraTrack.value = (node.modelScene?.camera ?? []).map(({position,yaw,elevation,distance})=>
          `${position} | ${yaw} | ${elevation} | ${distance}`).join('\n');
        modelStage.value = node.modelStage || 'studio';
        modelLight.value = node.modelLight || '';
        const actions = composition.modelActions(node);
        actionControl.hidden = stageControl.hidden || !actions.length;
        modelAction.replaceChildren(new Option(['Still pose','Pose fija','Stillestående positur'][this.locale],''),
          ...actions.map(({name},index)=>new Option(name || String(index+1),String(index))));
        modelAction.value = node.modelAction ?? '';
        const materials = composition.modelMaterials(node);
        const currentMaterial = material.value;
        editableMaterials.hidden = stageControl.hidden || !materials.length;
        material.replaceChildren(...materials.map(({index,name})=>new Option(
          `${index+1}. ${name || ['Material','Material','Materiale'][this.locale]}`,String(index))));
        if (materials.some(item=>String(item.index)===currentMaterial)) material.value = currentMaterial;
        syncMaterial();
        status.textContent = node.assetId && composition.hasImage(node) ? asset?.originalFileName || this.name(node.id)
          : node.assetId || node.requiredMedia ? this.tr('missing') : '';
        if (asset?.width && asset.height && composition.hasImage(node)) {
          const orientation = asset.width === asset.height ? 'square' : asset.width > asset.height ? 'landscape' : 'portraitSource';
          status.textContent += ' · ' + asset.width + ' × ' + asset.height + ' · ' + this.tr(orientation);
        }
        if (asset?.mimeType?.startsWith('video/') && composition.hasImage(node)) status.textContent += ' · ' + this.tr('footageBehavior');
        if (node.visual) status.textContent = root.StudioProceduralCatalog.get(node.visual.id)?.label[this.locale] || '';
        rights.replaceChildren();
        atlasHost.replaceChildren();
        if (!asset) return;
        const registry = root.StudioAssetRegistry;
        const review = make('p', '', this.tr(registry.rightsStatus(asset.rights)));
        const setRights = (key, value) => {
          asset.rights = { ...asset.rights, [key]: value };
          if (key === 'licenseId' || key === 'licenseUrl' || key === 'userOwned') asset.rights.confirmed = false;
          review.textContent = this.tr(registry.rightsStatus(asset.rights));
          if (key !== 'confirmed') rights.querySelector('[data-rights-confirmed]').checked = Boolean(asset.rights.confirmed);
          registry.updateRights(asset.id, asset.rights).catch(() => { status.textContent = this.tr('cacheRightsError'); });
        };
        rights.append(review);
        const bitmap = composition.bitmapFor(node);
        if (bitmap && asset.mimeType === 'image/png') atlasHost.append(this.poseAtlas(node, bitmap, treatment.syncTreatment));
        for (const key of ['license', 'licenseId', 'licenseUrl', 'creator', 'attribution', 'sourceUrl', 'modifications']) {
          const field = make('input', 'cs-input');
          field.maxLength = 500;
          field.type = key.endsWith('Url') ? 'url' : 'text';
          field.value = asset.rights?.[key] || '';
          field.addEventListener('change', () => {
            if (key.endsWith('Url') && field.value && !/^https?:\/\//i.test(field.value)) {
              field.value = asset.rights?.[key] || '';
              return;
            }
            setRights(key, field.value.trim());
          });
          rights.append(this.label(this.tr(key), field));
        }
        for (const [key, label] of [['userOwned','owned'],['confirmed','rightsConfirmed'],['attributionRequired','attributionRequired'],['shareAlike','shareAlike']]) {
          const field = make('input');
          field.type = 'checkbox';
          field.checked = Boolean(asset.rights?.[key]);
          if (key === 'confirmed') field.dataset.rightsConfirmed = '';
          field.addEventListener('change', () => {
            setRights(key, field.checked);
          });
          rights.append(this.label(this.tr(label), field));
        }
      };
      refresh();
      let revision = 0;
      const replace = async (file, provenance, method = 'local-file') => {
        if (!file) return;
        const project = app.project;
        const blobs = app.assetBlobs;
        const current = ++revision;
        let media;
        let mime = root.StudioLocalMedia.fileType(file);
        try {
          if (!root.StudioLocalMedia.types.test(mime)) throw new Error('Unsupported media');
          const limit = (mime.startsWith('video/') ? 48 : 15) * 1024 * 1024;
          if (file.size > limit) throw new Error('Media exceeds its size limit');
          let bytes = new Uint8Array(await file.arrayBuffer());
          media = await composition.load(bytes, mime);
          if (method === 'local-file' && stripMetadata.checked && /^image\/(jpeg|webp|png)$/.test(mime)) {
            const canvas = document.createElement('canvas');
            canvas.width = media.bitmap.width;
            canvas.height = media.bitmap.height;
            canvas.getContext('2d').drawImage(media.bitmap, 0, 0);
            const derivative = await new Promise(resolve => canvas.toBlob(resolve,'image/png'));
            if (!derivative || derivative.size > limit) throw new Error('Metadata-free image exceeds limit');
            bytes = new Uint8Array(await derivative.arrayBuffer());
            mime = 'image/png';
            method = 'local-metadata-stripped';
            provenance = { ...provenance, modifications: 'Re-encoded with orientation applied and source metadata removed' };
          }
          const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
          if (current !== revision || app.project !== project || !project.shots.some(shot => composition.dataFor(shot) === data)) return;
          const id = 'sha256:' + Array.from(digest, n => n.toString(16).padStart(2, '0')).join('');
          const existingBytes = Array.from(blobs.values()).reduce((total, entry) => total + entry.byteLength, 0);
          if ((!blobs.has(id) && existingBytes + bytes.length > 192 * 1024 * 1024) ||
            !composition.canAttach(project, node, media)) {
            status.textContent = this.tr('budgetError');
            return;
          }
          blobs.set(id, bytes);
          project.assets ||= [];
          if (!project.assets.some(asset => asset.id === id)) project.assets.push({
            id, mimeType: mime, originalFileName: method === 'local-metadata-stripped' ? file.name.replace(/\.[^.]+$/, '') + '.png' : file.name, source: 'import', sizeBytes: bytes.length,
            width: media.width ?? media.bitmap.width, height: media.height ?? media.bitmap.height, extractionMethod: method, durationSeconds: media.duration,
            rights: provenance || { license: '', attribution: '', sourceUrl: '' }
          });
          else if (provenance?.confirmed && root.StudioAssetRegistry.rightsStatus(project.assets.find(asset=>asset.id===id)?.rights) !== 'recorded') {
            const existing = project.assets.find(asset => asset.id === id);
            if (!existing.rights?.licenseId && !existing.rights?.license) existing.rights = provenance;
          }
          if (node.assetId !== id) {
            delete node.atlas;
            delete node.sourceStartFrame;
          }
          delete node.modelStage;
          delete node.modelLight;
          delete node.modelRoughness;
          delete node.modelAction;
          delete node.modelMaterialOverrides;
          delete node.modelScene;
          node.assetId = id;
          delete node.visual;
          node.requiredMedia = true;
          composition.setImage(node, media);
          media = null;
          refresh();
          app.render();
          const record = assetFor();
          const bitmap = composition.bitmapFor(node);
          root.StudioAssetRegistry.remember(record, bytes, bitmap).catch(() => {
            if (current === revision) status.textContent += ' · ' + this.tr('budgetError');
          });
          return true;
        } catch {
          if (current === revision) status.textContent = this.tr(mime.startsWith('model/') ? 'modelError' : 'fileError');
        } finally {
          media?.close();
          if (current === revision) input.value = '';
        }
      };
      const restageModel = async(overrides = node.modelMaterialOverrides ?? [], scene = node.modelScene ?? {})=>{
        const asset = assetFor();
        const project = app.project;
        const bytes = app.assetBlobs.get(node.assetId);
        if (!bytes || !asset?.mimeType?.startsWith('model/')) return;
        const selected = modelStage.value;
        const light = modelLight.value || undefined;
        const action = modelAction.value === '' ? undefined : Number(modelAction.value);
        if (!roughness.reportValidity()) return;
        const finish = roughness.value === '' ? undefined : roughness.valueAsNumber;
        const attempt = ++revision;
        let media;
        try {
          media = await composition.load(bytes,asset.mimeType,selected,light,finish,action,overrides,scene);
          if (attempt!==revision || app.project!==project || node.assetId!==asset.id ||
              !project.shots.some(shot=>composition.dataFor(shot)===data)) return;
          if (!composition.canAttach(project,node,media)) throw new Error('Model exceeds decoded media budget');
          node.modelStage = selected;
          if (light) node.modelLight = light;
          else delete node.modelLight;
          if (finish===undefined) delete node.modelRoughness;
          else node.modelRoughness = finish;
          if (action===undefined) delete node.modelAction;
          else node.modelAction = action;
          if (overrides.length) node.modelMaterialOverrides = overrides;
          else delete node.modelMaterialOverrides;
          if (Object.keys(scene).length) node.modelScene = scene;
          else delete node.modelScene;
          composition.setImage(node,media);
          media = null;
          refresh();
          app.render();
        } catch {
          if (attempt===revision) {
            refresh();
            status.textContent = selected==='orbit' || selected==='push'
              ? ['Camera movement could not start. Try a still 3D view or a PNG.',
                 'No se pudo iniciar el movimiento de cámara. Prueba una vista 3D fija o un PNG.',
                 'Kamerabevægelsen kunne ikke startes. Prøv en fast 3D-visning eller en PNG.'][this.locale]
              : this.tr('modelError');
          }
        } finally {
          media?.close();
        }
      };
      modelStage.addEventListener('change',()=>restageModel());
      modelLight.addEventListener('change',()=>restageModel());
      modelAction.addEventListener('change',()=>restageModel());
      roughness.addEventListener('change',()=>restageModel());
      input.addEventListener('change', () => replace(input.files[0]));
      group.addEventListener('dragover', event => {
        if (event.dataTransfer.types.includes('Files')) event.preventDefault();
      });
      group.addEventListener('drop', event => {
        if (!event.dataTransfer.files.length) return;
        event.preventDefault();
        replace(event.dataTransfer.files[0]);
      });
      restore.addEventListener('click', () => {
        revision++;
        node.assetId = null;
        delete node.sourceStartFrame;
        delete node.modelStage;
        delete node.modelLight;
        delete node.modelRoughness;
        delete node.modelAction;
        delete node.modelMaterialOverrides;
        delete node.modelScene;
        delete node.visual;
        delete node.atlas;
        delete node.requiredMedia;
        composition.clearImage(node);
        input.value = '';
        refresh();
        app.render();
      });
      const assets = make('button', 'cs-btn', this.tr('assets'));
      assets.type = 'button';
      assets.addEventListener('click', () => root.StudioAssetTray.launch({
        locale: this.locale, project: app.project, query: data.children.find(child => child.id === 'title')?.value || '',
        opener: assets, file: input,
        bind: async choice => {
          if (!assets.isConnected || app.project.shots?.[app.activeShotIndex]?.customData?.gallery !== data) return false;
          if (choice.file) return replace(choice.file, choice.rights, choice.method);
          revision++;
          composition.clearImage(node);
          node.assetId = null;
          delete node.sourceStartFrame;
          delete node.modelStage;
          delete node.modelLight;
          delete node.modelRoughness;
          delete node.modelAction;
          delete node.modelMaterialOverrides;
          delete node.modelScene;
          delete node.atlas;
          delete node.requiredMedia;
          if (choice.unresolved) {
            delete node.visual;
            node.requiredMedia = true;
          } else node.visual = choice.visual === null ? null : { ...choice.visual };
          refresh();
          app.render();
          return true;
        }
      }));
      const positionInputs = new Map();
      const moveButton = make('button','cs-btn',['Move media on canvas','Mover medio en el lienzo',
        'Flyt medie på lærredet'][this.locale]);
      moveButton.type = 'button';
      moveButton.setAttribute('aria-pressed','false');
      const help = make('p','',['Drag on the canvas or use arrow keys. Press Escape to finish.',
        'Arrastra en el lienzo o usa las flechas. Pulsa Escape para terminar.',
        'Træk på lærredet eller brug piletasterne. Tryk Escape for at afslutte.'][this.locale]);
      help.hidden = true;
      moveButton.addEventListener('click',()=>{
        if (this.mediaMove?.node===node) {
          this.setMediaMoveTarget(null);
          return;
        }
        this.setMediaMoveTarget({project:app.project,data,node,button:moveButton,help,updateControls:()=>{
          for (const [key,control] of positionInputs) control.value = node[key];
        }});
      });
      group.append(moveButton,help);
      group.append(this.label(this.name(node.id), input), this.label(this.tr('privacyStrip'), stripMetadata), assets, restore, status, rights, treatment, stageControl, lightControl, materialControl, actionControl, editableMaterials, sceneControls, sourceControl, atlasHost);
      for (const [key, label, min, max, step] of [
        ['x', 'horizontal', -20, 20, 1], ['y', 'vertical', -20, 20, 1],
        ['scale', 'scale', .5, 1.5, .05], ['z', 'depth', 0, 8, 1]
      ]) {
        const control = make('input');
        if (key==='x' || key==='y') positionInputs.set(key,control);
        Object.assign(control, { type: 'range', min, max, step, value: node[key] });
        control.dataset.blocking = key;
        control.addEventListener('input', () => {
          node[key] = control.valueAsNumber;
          app.render();
        });
        group.append(this.label(this.tr(label), control));
      }
      this.host.append(group);
    }
    poseAtlas(node, bitmap, syncTreatment) {
      const details = make('details');
      const list = make('div');
      const status = make('p');
      status.setAttribute('role', 'status');
      const atlasApi = root.StudioPoseAtlas;
      details.append(make('summary', '', this.tr('poseAtlas')));
      const range = (min, max, step, value) => {
        const control = make('input', 'cs-input');
        Object.assign(control, { type: 'number', min, max, step, value });
        return control;
      };
      const button = (label, action) => {
        const control = make('button', 'cs-btn', this.tr(label));
        control.type = 'button';
        control.addEventListener('click', action);
        return control;
      };
      const redraw = () => {
        if (!details.open) return;
        list.replaceChildren();
        const atlas = node.atlas;
        if (!atlas) return;
        for (const [index, pose] of atlas.poses.entries()) {
          const group = make('fieldset', 'cs-gallery-media');
          group.append(make('legend', '', String(index + 1)));
          const canvas = make('canvas');
          canvas.width = 56;
          canvas.height = 56;
          const alpha = atlasApi.silhouette(canvas, atlas, pose, bitmap);
          const edge=make('canvas');
          edge.width=112;
          edge.height=56;
          edge.setAttribute('role','img');
          edge.setAttribute('aria-label',this.tr('alphaEdge'));
          atlasApi.edgePreview(edge,atlas,pose,bitmap);
          canvas.setAttribute('aria-hidden', 'true');
          const name = make('input', 'cs-input');
          name.maxLength = 60;
          name.value = pose.name;
          name.addEventListener('input', () => { pose.name = name.value; });
          const role = make('select', 'cs-select');
          for (const value of atlasApi.roles) role.add(new Option(this.tr(value), value));
          role.value = pose.role;
          role.addEventListener('change', () => {
            pose.role = role.value;
            this.app.render();
          });
          group.append(canvas, edge, make('span', '', this.tr(alpha ? 'alphaPresent' : 'alphaMissing')),
            this.label(this.tr('poseName'), name), this.label(this.tr('role'), role));
          for (const [axis, key] of [['x', 'pivotX'], ['y', 'pivotY']]) {
            const input = range(0, 1, .01, pose[axis]);
            input.addEventListener('change', () => {
              if (input.checkValidity() && input.value !== '') pose[axis] = input.valueAsNumber;
              input.value = pose[axis];
              this.app.render();
            });
            group.append(this.label(this.tr(key), input));
          }
          for (const [delta, label] of [[-1, 'earlier'], [1, 'later']]) {
            const to = index + delta;
            const move = button(label, () => {
              [atlas.poses[index], atlas.poses[to]] = [atlas.poses[to], atlas.poses[index]];
              redraw();
              list.children[to].querySelector('input').focus();
              this.app.render();
            });
            move.disabled = to < 0 || to >= atlas.poses.length;
            group.append(move);
          }
          list.append(group);
        }
      };
      const columns = range(1, 8, 1, node.atlas?.columns ?? 1);
      const rows = range(1, 8, 1, node.atlas?.rows ?? 1);
      details.addEventListener('toggle', redraw);
      details.append(this.label(this.tr('columns'), columns), this.label(this.tr('rows'), rows),
        button('applyGrid', () => {
          const width = columns.valueAsNumber;
          const height = rows.valueAsNumber;
          if (!columns.checkValidity() || !rows.checkValidity() || width * height > 32 ||
            bitmap.width % width !== 0 || bitmap.height % height !== 0) {
            status.textContent = this.tr('gridError');
            return;
          }
          status.textContent = '';
          if (node.atlas?.columns !== width || node.atlas?.rows !== height) node.atlas = atlasApi.grid(width, height);
          syncTreatment();
          redraw();
          this.app.render();
        }), button('clearGrid', () => {
          delete node.atlas;
          syncTreatment();
          status.textContent = '';
          redraw();
          this.app.render();
        }), status, list);
      return details;
    }

    treatment(node,data) {
      const details = make('details');
      details.append(make('summary', '', this.tr('treatment')));
      const { ranges, choices } = root.StudioMediaPresenter;
      const fields = new Map();
      const supportsFilters = 'filter' in document.createElement('canvas').getContext('2d');
      const note = make('p');
      note.id = 'cs-treatment-help-' + node.id;
      details.append(note);
      const add = (key, control) => {
        fields.set(key, control);
        control.setAttribute('aria-describedby',note.id);
        details.append(this.label(this.tr(key),control));
      };
      details.syncTreatment = () => {
        const reasons = new Set();
        if (!supportsFilters) reasons.add(this.tr('treatmentFilters'));
        const options = node.treatment || {};
        for (const [key, input] of fields) {
          let reason;
          if (!node.assetId || !composition.hasImage(node)) reason = 'treatmentAsset';
          else if (node.atlas && ['focalX','focalY'].includes(key)) reason = 'treatmentPivot';
          else if (key==='radius' && options.mask==='ellipse' && !options.shadow) reason = 'treatmentEllipse';
          else if ((key==='maskX' && (options.maskWidth ?? 1)>=1) || (key==='maskY' && (options.maskHeight ?? 1)>=1)) reason = 'treatmentMaskSize';
          else if (['focalX','focalY','parallax'].includes(key) && options.fit !== 'cover') reason = 'treatmentCover';
          else if (['overlayStart','overlayEnd'].includes(key) && (!options.device || options.device === 'none') && !options.glare) reason = 'treatmentOverlay';
          else if (key === 'frameColor' && (!options.device || options.device === 'none') && !options.shadow && !options.stroke) reason = 'treatmentColor';
          input.disabled = Boolean(reason);
          if (reason) reasons.add(this.tr(reason));
        }
        note.textContent = [...reasons].join(' ');
      };
      const applyTreatment = (next) => {
        if (next && Object.keys(next).length) node.treatment = { ...next };
        else delete node.treatment;
        if (composition.dataFor(this.app.project.shots[this.app.activeShotIndex]) === data) {
          for (const [k, ctrl] of fields) {
            if (k in ranges) ctrl.value = node.treatment?.[k] ?? ranges[k][2];
            else if (k in choices) ctrl.value = node.treatment?.[k] ?? choices[k][0];
            else if (k === 'frameColor') ctrl.value = node.treatment?.[k] ?? '#202b34';
          }
          details.syncTreatment();
        }
        this.app.render();
      };
      const update = (key, value) => {
        const input = fields.get(key);
        if (input?.disabled) return;
        const before = node.treatment ? { ...node.treatment } : undefined;
        const after = { ...(node.treatment || {}), [key]: value };
        if (this.app.commands) {
          this.app.commands.execute({
            name: 'CHANGE_MEDIA_TREATMENT',
            execute: () => applyTreatment(after),
            undo: () => applyTreatment(before)
          });
        } else {
          applyTreatment(after);
        }
      };
      const updateMask = value => {
        const before = node.treatment?.mask;
        const after = value==='rectangle' ? undefined : value;
        if (before===after) return;
        const apply = mask => {
          if (mask) node.treatment = {...node.treatment,mask};
          else if (node.treatment) {
            delete node.treatment.mask;
            if (!Object.keys(node.treatment).length) delete node.treatment;
          }
          const app = this.app;
          if (composition.dataFor(app.project.shots[app.activeShotIndex])===data) {
            const active = this.host.querySelector(`[data-media-mask="${node.id}"]`);
            if (active) {
              active.value = mask ?? 'rectangle';
              active.closest('details').syncTreatment();
            }
          }
        };
        if (this.app.commands) this.app.commands.execute({
          name:'CHANGE_MEDIA_MASK',execute:()=>apply(after),undo:()=>apply(before)
        });
        else apply(after);
        this.app.render();
      };
      for (const [key, values] of Object.entries(choices)) {
        const select = make('select', 'cs-select');
        for (const value of values) {
          const option = new Option(this.tr(value), value);
          if (key === 'look' && !supportsFilters && !['original','duotone','toon'].includes(value)) option.disabled = true;
          select.add(option);
        }
        select.value = node.treatment?.[key] ?? values[0];
        select.setAttribute('aria-label', this.tr(key));
        if (key==='mask') select.dataset.mediaMask = node.id;
        select.addEventListener('change', () => key==='mask' ? updateMask(select.value) : update(key, select.value));
        add(key, select);
      }
      for (const [key, [min, max, fallback]] of Object.entries(ranges)) {
        const input = make('input');
        Object.assign(input, { type: 'range', min, max, step: '.01', value: node.treatment?.[key] ?? fallback });
        let pendingBefore;
        input.addEventListener('input', () => {
          if (input.disabled) return;
          if (pendingBefore === undefined) pendingBefore = node.treatment ? { ...node.treatment } : undefined;
          node.treatment = { ...node.treatment, [key]: input.valueAsNumber };
          details.syncTreatment();
          this.app.render();
        });
        input.addEventListener('change', () => {
          if (input.disabled) {
            pendingBefore = undefined;
            return;
          }
          const before = pendingBefore !== undefined ? pendingBefore : (node.treatment ? { ...node.treatment } : undefined);
          pendingBefore = undefined;
          const after = { ...(before || {}), ...(node.treatment || {}), [key]: input.valueAsNumber };
          if (JSON.stringify(before) === JSON.stringify(after)) return;
          if (this.app.commands) {
            this.app.commands.execute({
              name: 'CHANGE_MEDIA_TREATMENT',
              execute: () => applyTreatment(after),
              undo: () => applyTreatment(before)
            });
          } else {
            applyTreatment(after);
          }
        });
        add(key, input);
      }
      const color = make('input');
      color.type = 'color';
      color.value = node.treatment?.frameColor ?? '#202b34';
      color.addEventListener('input', () => update('frameColor', color.value));
      add('frameColor', color);
      return details;
    }

  }

  root.StudioShotGallery = StudioShotGallery;
})(window);
