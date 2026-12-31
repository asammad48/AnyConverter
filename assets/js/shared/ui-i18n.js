/* Spanish and Danish text for interface strings that tool scripts and markup still supply in English.
   Loaded by shared.js on /es/ and /da/ pages only. Never touches user input or generated output. */
(function () {
  'use strict';
  var lang = (document.documentElement.lang || '').slice(0, 2);
  if (lang !== 'es' && lang !== 'da') return;
  var col = lang === 'es' ? 1 : 2;

  // English | Spanish | Danish
  var ROWS = `
Start|Iniciar|Start
Stop|Detener|Stop
Pause|Pausa|Pause
Resume|Continuar|Fortsæt
Copy|Copiar|Kopiér
Copy IP|Copiar IP|Kopiér IP
Copy Text|Copiar texto|Kopiér tekst
Copy CSS|Copiar CSS|Kopiér CSS
Copied!|¡Copiado!|Kopieret!
✓ Copied!|✓ ¡Copiado!|✓ Kopieret!
Copied to clipboard!|¡Copiado al portapapeles!|Kopieret til udklipsholderen!
Link copied!|¡Enlace copiado!|Link kopieret!
Link copied to clipboard!|¡Enlace copiado al portapapeles!|Link kopieret til udklipsholderen!
Clear|Borrar|Ryd
Close|Cerrar|Luk
✕ Close|✕ Cerrar|✕ Luk
Download|Descargar|Download
Upload|Subir|Upload
Download PDF|Descargar PDF|Download PDF
Download .html|Descargar .html|Download .html
Upload .log|Subir .log|Upload .log
Fullscreen|Pantalla completa|Fuld skærm
Exit fullscreen (Esc)|Salir de pantalla completa (Esc)|Luk fuld skærm (Esc)
Smaller font|Letra más pequeña|Mindre skrift
Larger font|Letra más grande|Større skrift
Errors|Errores|Fejl
Error|Error|Fejl
Output|Salida|Output
Input|Entrada|Input
Ready|Listo|Klar
Yes|Sí|Ja
No|No|Nej
None|Ninguno|Ingen
Valid|Válido|Gyldig
Auto|Automático|Automatisk
Original|Original|Original
Header|Cabecera|Header
Type|Tipo|Type
Text|Texto|Tekst
Version|Versión|Version
Format|Formato|Format
Dimensions|Dimensiones|Dimensioner
Total|Total|I alt
Total:|Total:|I alt:
Subtotal:|Subtotal:|Subtotal:
Minimum|Mínimo|Minimum
Maximum|Máximo|Maksimum
Standard|Estándar|Standard
Ordinal|Ordinal|Ordenstal
Ratio|Proporción|Forhold
Decimal|Decimal|Decimal
Scale|Escala|Skala
Separator|Separador|Skilletegn
Separator:|Separador:|Skilletegn:
Work|Trabajo|Arbejde
Short Break|Descanso corto|Kort pause
Long Break|Descanso largo|Lang pause
Strong|Fuerte|Stærk
Poor|Deficiente|Dårlig
Borderline|Justo|På grænsen
Email|Correo|E-mail
Pink|Rosa|Pink
Rust|Óxido|Rust
Cyan|Cian|Cyan
Magenta|Magenta|Magenta
Browser|Navegador|Browser
Operating System|Sistema operativo|Operativsystem
Language|Idioma|Sprog
Languages|Idiomas|Sprog
Platform|Plataforma|Platform
Cookies Enabled|Cookies activadas|Cookies aktiveret
Online|En línea|Online
Do Not Track|No rastrear|Spor ikke
Not set|Sin configurar|Ikke angivet
Supported|Compatible|Understøttet
Viewport Size|Tamaño de la ventana|Viewport-størrelse
CPU Cores|Núcleos de CPU|CPU-kerner
Device Memory|Memoria del dispositivo|Enhedens hukommelse
Connection Type|Tipo de conexión|Forbindelsestype
WebGL Support|Soporte WebGL|WebGL-understøttelse
Timezone|Zona horaria|Tidszone
User Agent|Agente de usuario|User agent
Screen Resolution|Resolución de pantalla|Skærmopløsning
Color Depth|Profundidad de color|Farvedybde
Device Pixel Ratio|Relación de píxeles|Pixelforhold
Touch Points|Puntos táctiles|Berøringspunkter
Available Screen|Pantalla disponible|Tilgængelig skærm
Viewport (Window)|Ventana visible|Viewport (vindue)
Outer Window|Ventana exterior|Ydre vindue
Physical Resolution|Resolución física|Fysisk opløsning
Orientation|Orientación|Retning
Landscape|Horizontal|Liggende
Breakpoint ruler|Regla de breakpoints|Breakpoint-lineal
Resize log|Registro de cambios de tamaño|Log over størrelsesændringer
CSS Breakpoint|Breakpoint CSS|CSS-breakpoint
Input chars|Caracteres de entrada|Tegn ind
Output chars|Caracteres de salida|Tegn ud
Bytes|Bytes|Bytes
URL-safe encoding|Codificación segura para URL|URL-sikker kodning
Line wrap (76 chars)|Ajuste de línea (76 caracteres)|Linjeskift (76 tegn)
Text (max 20 chars)|Texto (máx. 20 caracteres)|Tekst (maks. 20 tegn)
1x (small)|1x (pequeño)|1x (lille)
2x (medium)|2x (mediano)|2x (mellem)
3x (large)|3x (grande)|3x (stor)
Fill Character|Carácter de relleno|Fyldtegn
16:9 (Widescreen)|16:9 (panorámico)|16:9 (bredformat)
4:3 (Classic TV)|4:3 (TV clásica)|4:3 (klassisk tv)
1:1 (Square)|1:1 (cuadrado)|1:1 (kvadrat)
21:9 (Ultrawide)|21:9 (ultrapanorámico)|21:9 (ultrabred)
3:2 (DSLR Photo)|3:2 (foto réflex)|3:2 (spejlreflexfoto)
2:3 (Portrait)|2:3 (vertical)|2:3 (stående)
9:16 (Mobile)|9:16 (móvil)|9:16 (mobil)
5:4 (Monitor)|5:4 (monitor)|5:4 (skærm)
— Widescreen video/TV|— Vídeo/TV panorámico|— Bredformat video/tv
Imperial (lb/in)|Imperial (lb/in)|Britiske mål (lb/in)
Blood Type|Grupo sanguíneo|Blodtype
Can Donate To|Puede donar a|Kan donere til
Can Receive From|Puede recibir de|Kan modtage fra
Twitter / X|Twitter / X|Twitter / X
LinkedIn post|Publicación de LinkedIn|LinkedIn-opslag
Instagram bio|Biografía de Instagram|Instagram-bio
Meta description|Metadescripción|Metabeskrivelse
Google title|Título en Google|Google-titel
SMS message|Mensaje SMS|SMS-besked
H Offset|Desplazamiento H|Vandret forskydning
V Offset|Desplazamiento V|Lodret forskydning
Indent|Sangría|Indrykning
2 spaces|2 espacios|2 mellemrum
4 spaces|4 espacios|4 mellemrum
Depth|Profundidad|Dybde
Keys|Claves|Nøgler
Normal (13px)|Normal (13px)|Normal (13px)
Formatter|Formatear|Formatér
Minifier|Minificar|Minificér
Validator|Validar|Validér
Payload|Contenido|Nyttelast
Elements|Elementos|Elementer
XML declaration|Declaración XML|XML-erklæring
Paste or type XML|Pega o escribe XML|Indsæt eller skriv XML
Paste or type JSON|Pega o escribe JSON|Indsæt eller skriv JSON
Output will appear here…|El resultado aparecerá aquí…|Resultatet vises her…
JSON Input|Entrada JSON|JSON-input
YAML Output|Salida YAML|YAML-output
Markdown Input|Entrada Markdown|Markdown-input
HTML Input|Entrada HTML|HTML-input
Morse Code|Código morse|Morsekode
Original (A)|Original (A)|Original (A)
auto (id, uuid, key…)|automático (id, uuid, key…)|automatisk (id, uuid, key…)
Smart|Inteligente|Smart
Uppercase output|Salida en mayúsculas|Store bogstaver
Live hash on input|Calcular al escribir|Beregn mens du skriver
Input size|Tamaño de entrada|Inputstørrelse
Algorithms|Algoritmos|Algoritmer
MD5 bits|Bits MD5|MD5-bit
SHA-256 bits|Bits SHA-256|SHA-256-bit
Strip metadata (EXIF)|Eliminar metadatos (EXIF)|Fjern metadata (EXIF)
Auto-download on convert|Descargar al convertir|Download efter konvertering
No images selected yet.|Todavía no hay imágenes.|Ingen billeder valgt endnu.
Presets|Valores predefinidos|Forudindstillinger
Cashback %|Reembolso %|Cashback %
0 marked|0 marcados|0 markeret
Ping|Ping|Ping
Download speed|Descarga|Download
Phase|Fase|Fase
4K streaming|Streaming 4K|4K-streaming
HD video calls|Videollamadas HD|HD-videoopkald
Online gaming|Juegos online|Onlinespil
Large uploads|Subidas grandes|Store uploads
Recent runs|Pruebas recientes|Seneste test
Run a test to save local history.|Haz una prueba para guardar el historial.|Kør en test for at gemme historik lokalt.
IP Address (leave blank for your IP)|Dirección IP (déjalo vacío para la tuya)|IP-adresse (lad stå tom for din egen)
Look Up|Buscar|Slå op
My IP|Mi IP|Min IP
Looking up…|Buscando…|Slår op…
Lookup quality|Calidad de la búsqueda|Opslagets kvalitet
Trying public IP lookup services…|Consultando servicios de búsqueda…|Spørger offentlige opslagstjenester…
All lookup services failed. Please try again later.|Fallaron todos los servicios. Inténtalo más tarde.|Alle opslagstjenester fejlede. Prøv igen senere.
Click any year to inspect months|Haz clic en un año para ver los meses|Klik på et år for at se månederne
Type a password to estimate attack time.|Escribe una contraseña para estimar el tiempo de ataque.|Skriv en adgangskode for at anslå angrebstiden.
Crack-time estimate|Tiempo estimado para descifrarla|Anslået tid til at knække den
Detected patterns|Patrones detectados|Fundne mønstre
No password entered.|No has escrito ninguna contraseña.|Ingen adgangskode indtastet.
Privacy|Privacidad|Privatliv
Never sent anywhere. Breach check is off.|No se envía a ningún sitio. La comprobación de filtraciones está desactivada.|Sendes ingen steder. Tjek af datalæk er slået fra.
Common Use|Uso habitual|Typisk brug
No tasks here|No hay tareas aquí|Ingen opgaver her
No tasks yet.|Todavía no hay tareas.|Ingen opgaver endnu.
Habit|Hábito|Vane
Mon|Lun|Man
Tue|Mar|Tir
Wed|Mié|Ons
Thu|Jue|Tor
Fri|Vie|Fre
Sat|Sáb|Lør
Sun|Dom|Søn
Done|Hecho|Udført
Streak|Racha|Stime
No habits yet. Add one above to start tracking.|Aún no hay hábitos. Añade uno arriba para empezar.|Ingen vaner endnu. Tilføj en ovenfor for at komme i gang.
Email & plan|Correo y plan|E-mail og plan
Deep work|Trabajo concentrado|Fordybelse
Lunch|Almuerzo|Frokost
Meetings|Reuniones|Møder
Admin|Gestiones|Administration
Please enter at least 2 options.|Escribe al menos 2 opciones.|Skriv mindst 2 muligheder.
Add at least 2 options.|Añade al menos 2 opciones.|Tilføj mindst 2 muligheder.
Please enter some items first.|Escribe primero algunos elementos.|Indtast nogle elementer først.
Add agenda items to see the projected end time.|Añade puntos a la agenda para ver la hora de fin prevista.|Tilføj punkter til dagsordenen for at se forventet sluttidspunkt.
Start Test|Iniciar prueba|Start test
Peak|Pico|Spids
Animation|Animación|Animation
📸 Snapshot|📸 Captura|📸 Snapshot
Driver|Número conductor|Drivertal
Ascendant|Ascendente|Ascendant
Descendant|Descendente|Descendant
System|Sistema|System
Pixels|Píxeles|Pixels
Letter (612×792 pt)|Carta (612×792 pt)|Letter (612×792 pt)
Unix Timestamp|Marca de tiempo Unix|Unix-tidsstempel
0 seconds ago|hace 0 segundos|0 sekunder siden
Encode spaces as +|Codificar espacios como +|Kod mellemrum som +
Live conversion|Conversión en directo|Konvertér løbende
Encoded|Codificado|Kodet
No hyphens|Sin guiones|Uden bindestreger
Braces|Llaves|Klammer
Validate / decode UUID|Validar / descodificar UUID|Validér / afkod UUID
Paste a UUID|Pega un UUID|Indsæt et UUID
Paste a UUID to see version and variant.|Pega un UUID para ver su versión y variante.|Indsæt et UUID for at se version og variant.
Not a valid UUID format.|El formato UUID no es válido.|Ikke et gyldigt UUID-format.
UUID v7 (time-ordered)|UUID v7 (ordenado por tiempo)|UUID v7 (tidssorteret)
+ Add City|+ Añadir ciudad|+ Tilføj by
Enter Number (1–3,999,999)|Escribe un número (1–3.999.999)|Indtast et tal (1–3.999.999)
Enter value…|Escribe un valor…|Indtast værdi…
Log input|Registro de entrada|Log-input
Quick Patterns|Patrones rápidos|Hurtige mønstre
IP address|Dirección IP|IP-adresse
Date YYYY-MM-DD|Fecha AAAA-MM-DD|Dato ÅÅÅÅ-MM-DD
Email address|Correo electrónico|E-mailadresse
HTTP status code|Código de estado HTTP|HTTP-statuskode
[LOG LEVEL]|[NIVEL DE LOG]|[LOGNIVEAU]
Stack trace line|Línea de traza|Stack trace-linje
JSON log level|Nivel de log JSON|JSON-logniveau
ISO timestamp|Marca de tiempo ISO|ISO-tidsstempel
Include line numbers|Incluir números de línea|Medtag linjenumre
Group by capture|Agrupar por captura|Gruppér efter capture
Matches|Coincidencias|Matches
Groups|Grupos|Grupper
Lines|Líneas|Linjer
Matches will appear here…|Las coincidencias aparecerán aquí…|Matches vises her…
Paste log text to see matches…|Pega un registro para ver coincidencias…|Indsæt logtekst for at se matches…
Paste log text to test your pattern…|Pega un registro para probar el patrón…|Indsæt logtekst for at teste mønsteret…
No matches found|No hay coincidencias|Ingen matches
No matches to copy|No hay coincidencias que copiar|Ingen matches at kopiere
No matches to export|No hay coincidencias que exportar|Ingen matches at eksportere
Bookmark line|Marcar línea|Bogmærk linje
No notes match.|Ninguna nota coincide.|Ingen noter matcher.
That file is not a notes export.|Ese archivo no es una exportación de notas.|Filen er ikke en eksport af noter.
Type something to see the code.|Escribe algo para ver el código.|Skriv noget for at se koden.
Contrast is good for scanning.|El contraste es adecuado para escanear.|Kontrasten er god til scanning.
Enter watermark text.|Escribe el texto de la marca de agua.|Indtast vandmærketekst.
Enter a valid number.|Introduce un número válido.|Indtast et gyldigt tal.
Enter a valid number in every field.|Introduce un número válido en cada campo.|Indtast et gyldigt tal i alle felter.
Enter a valid price and quantity.|Introduce un precio y una cantidad válidos.|Indtast en gyldig pris og antal.
Enter at least one value.|Introduce al menos un valor.|Indtast mindst én værdi.
Too many discounts to check every order.|Hay demasiados descuentos para comprobar cada orden.|For mange rabatter til at tjekke alle rækkefølger.
Your order is already the best.|Tu orden ya es el mejor.|Din rækkefølge er allerede den bedste.
You are already at or below this price.|Ya estás en este precio o por debajo.|Du er allerede på eller under denne pris.
Camera access denied.|Acceso a la cámara denegado.|Adgang til kameraet blev afvist.
Microphone access denied.|Acceso al micrófono denegado.|Adgang til mikrofonen blev afvist.
Please enter a bedtime.|Indica la hora de acostarte.|Angiv en sengetid.
Please enter a wake-up time.|Indica la hora de despertar.|Angiv et opvågningstidspunkt.
Click or press Space / → to advance · Esc to exit|Haz clic o pulsa Espacio / → para avanzar · Esc para salir|Klik eller tryk Mellemrum / → for næste · Esc for at afslutte
Click or → to advance · ← to go back · Esc to exit|Clic o → para avanzar · ← para volver · Esc para salir|Klik eller → for næste · ← tilbage · Esc for at afslutte
Checkerboard|Damero|Skakternet
Fine Lines|Líneas finas|Fine linjer
Viewing Angle|Ángulo de visión|Synsvinkel
Gamma Steps|Escalones de gamma|Gammatrin
Downloaded!|¡Descargado!|Downloadet!
Nothing to copy|No hay nada que copiar|Intet at kopiere
Format JSON first|Formatea primero el JSON|Formatér JSON først
No data found|No se encontraron datos|Ingen data fundet
No data found in CSV|El CSV no contiene datos|Ingen data i CSV-filen
Load CSV data first|Carga primero los datos CSV|Indlæs CSV-data først
Load or paste CSV data first|Carga o pega primero los datos CSV|Indlæs eller indsæt CSV-data først
Paste some CSV data first|Pega primero datos CSV|Indsæt CSV-data først
CSV parser loading — please wait a moment|Cargando el lector CSV, espera un momento|CSV-læseren indlæses, vent et øjeblik
CSV parser loading — please wait|Cargando el lector CSV, espera|CSV-læseren indlæses, vent
CSV parser loading, please wait|Cargando el lector CSV, espera|CSV-læseren indlæses, vent
Query executed. No rows returned.|Consulta ejecutada. No devolvió filas.|Forespørgslen blev kørt uden rækker.
This format is not supported by your browser.|Tu navegador no admite este formato.|Din browser understøtter ikke dette format.
Paste from clipboard not available — use Ctrl+V|No se puede pegar desde el portapapeles: usa Ctrl+V|Kan ikke indsætte fra udklipsholderen – brug Ctrl+V
Cleared line bookmarks|Marcadores de línea eliminados|Linjebogmærker fjernet
Downloaded data.sql|data.sql descargado|data.sql er downloadet
Downloaded formatted.json|formatted.json descargado|formatted.json er downloadet
Downloaded formatted.xml|formatted.xml descargado|formatted.xml er downloadet
Error rendering Markdown.|Error al mostrar el Markdown.|Fejl ved visning af Markdown.
Loading renderer...|Cargando el visor...|Indlæser visning...
Loading mid-market rates...|Cargando tipos de cambio...|Henter valutakurser...
Invalid Dialect|Dialecto no válido|Ugyldig dialekt
✕ Current exchange rate unavailable.|✕ Tipo de cambio no disponible.|✕ Aktuel valutakurs er ikke tilgængelig.
Live market rates could not be retrieved and no verified cached rates are available. Please check your internet connection and retry.|No se pudieron obtener los tipos y no hay datos guardados. Revisa la conexión e inténtalo de nuevo.|Kurserne kunne ikke hentes, og der er ingen gemte kurser. Tjek internetforbindelsen og prøv igen.
Real-World Bank & Transfer Fee Estimator|Estimador de comisiones bancarias y de transferencia|Beregner for bank- og overførselsgebyrer
Bank FX Spread / Markup (%)|Margen cambiario del banco (%)|Bankens valutatillæg (%)
Fixed Outgoing Wire Fee (Send Currency)|Comisión fija de envío (moneda de origen)|Fast overførselsgebyr (afsendervaluta)
Effective Amount Received:|Importe real recibido:|Faktisk modtaget beløb:
Effective Execution Rate:|Tipo de cambio efectivo:|Faktisk kurs:
Total Cost (Spread Markup + Wire Fee):|Coste total (margen + comisión):|Samlet omkostning (tillæg + gebyr):
Mid-market rates shown are indicative benchmark rates. Banks typically charge a markup on top of them.|Los tipos mostrados son de referencia. Los bancos suelen añadir un margen.|De viste kurser er vejledende. Banker lægger normalt et tillæg oveni.
Choose a PDF file.|Elige un archivo PDF.|Vælg en PDF-fil.
Please choose a PDF file.|Elige un archivo PDF.|Vælg en PDF-fil.
Please upload a PDF first.|Sube primero un PDF.|Upload en PDF først.
Please add images first.|Añade primero imágenes.|Tilføj billeder først.
Please draw your signature first.|Dibuja primero tu firma.|Tegn din underskrift først.
Fill in all fields.|Completa todos los campos.|Udfyld alle felter.
Fill in page, X and Y.|Indica la página, X e Y.|Angiv side, X og Y.
Enter a password.|Introduce una contraseña.|Indtast en adgangskode.
Incorrect password. Please try again.|Contraseña incorrecta. Inténtalo de nuevo.|Forkert adgangskode. Prøv igen.
Owner password is required.|Se necesita la contraseña de propietario.|Ejeradgangskode er påkrævet.
Password must be at least 4 characters.|La contraseña debe tener al menos 4 caracteres.|Adgangskoden skal være mindst 4 tegn.
Passwords do not match.|Las contraseñas no coinciden.|Adgangskoderne er ikke ens.
Enter some HTML first.|Introduce primero el HTML.|Indtast HTML først.
Enter text content.|Introduce el texto.|Indtast tekst.
Add at least one annotation.|Añade al menos una anotación.|Tilføj mindst én anmærkning.
Add at least one blackout area.|Añade al menos un área que tapar.|Tilføj mindst ét område, der skal dækkes.
No annotations added yet.|Todavía no hay anotaciones.|Ingen anmærkninger endnu.
No blackouts added yet.|Todavía no hay áreas tapadas.|Ingen dækkede områder endnu.
No differences found.|No se encontraron diferencias.|Ingen forskelle fundet.
No fillable form fields found in this PDF.|Este PDF no tiene campos rellenables.|PDF-filen har ingen udfyldelige felter.
Export field JSON|Exportar campos en JSON|Eksportér felter som JSON
Fill sample values|Rellenar con ejemplos|Udfyld med eksempler
Applying blackouts…|Aplicando zonas tapadas…|Anvender dækninger…
Applying edits…|Aplicando cambios…|Anvender ændringer…
Applying security settings…|Aplicando la seguridad…|Anvender sikkerhedsindstillinger…
Converting to PDF…|Convirtiendo a PDF…|Konverterer til PDF…
Cropping PDF…|Recortando el PDF…|Beskærer PDF…
Embedding signature…|Insertando la firma…|Indsætter underskriften…
Encrypting PDF…|Cifrando el PDF…|Krypterer PDF…
Filling form…|Rellenando el formulario…|Udfylder formularen…
Optimising PDF…|Optimizando el PDF…|Optimerer PDF…
Reading PDF metadata...|Leyendo los metadatos...|Læser PDF-metadata...
Rebuilding PDF and clearing selected fields...|Reconstruyendo el PDF y borrando los campos...|Genopbygger PDF og rydder felterne...
Rendering…|Generando…|Genererer…
Unlocking PDF…|Desbloqueando el PDF…|Låser PDF op…
Done! PDF downloaded.|¡Listo! PDF descargado.|Færdig! PDF downloadet.
Done! Password removed successfully.|¡Listo! Contraseña eliminada.|Færdig! Adgangskoden er fjernet.
Done! Security restrictions applied.|¡Listo! Restricciones aplicadas.|Færdig! Begrænsningerne er anvendt.
Done! Text extracted successfully.|¡Listo! Texto extraído.|Færdig! Teksten er udtrukket.
Done! PDF encrypted with RC4-40. Open in any PDF viewer and it will ask for your password.|¡Listo! PDF cifrado con RC4-40. Cualquier visor pedirá la contraseña.|Færdig! PDF er krypteret med RC4-40. PDF-læseren beder om adgangskoden.
Could not load the PDF library. Check your connection and try again.|No se pudo cargar la biblioteca PDF. Revisa la conexión.|PDF-biblioteket kunne ikke indlæses. Tjek forbindelsen.
Input contains characters that are not valid Base64.|La entrada contiene caracteres que no son Base64.|Input indeholder tegn, der ikke er gyldig Base64.
JSON must be an array of objects to convert to CSV|El JSON debe ser una lista de objetos para convertirlo a CSV|JSON skal være en liste af objekter for at blive til CSV
Please enter JSON to validate|Escribe un JSON para validarlo|Indtast JSON, der skal valideres
Please enter XML|Escribe un XML|Indtast XML
YAML Input|Entrada YAML|YAML-input
JSON Output|Salida JSON|JSON-output
key: value|clave: valor|nøgle: værdi
Paste Morse code here — use / to separate words|Pega el código morse: usa / para separar palabras|Indsæt morsekode – brug / mellem ord
Type text to encode…|Escribe el texto que quieres codificar…|Skriv tekst, der skal kodes…
Status|Estado|Status
Download CSV|Descargar CSV|Download CSV
`;

  var MAP = {};
  ROWS.split('\n').forEach(function (row) {
    var p = row.split('|');
    if (p.length === 3) MAP[p[0]] = p[col];
  });

  var MONTHS = { es: { Jan: 'ene', Apr: 'abr', Aug: 'ago', Dec: 'dic', May: 'may' }, da: { May: 'maj', Oct: 'okt' } };
  function months(s) {
    return s.replace(/\b(Jan|Apr|Aug|Dec|May|Oct)\b/g, function (m) { return MONTHS[lang][m] || m.toLowerCase(); });
  }
  var currencyNames = null;
  try { currencyNames = new Intl.DisplayNames([lang], { type: 'currency' }); } catch (e) {}

  var es = lang === 'es';
  var RULES = [
    [/^([A-Z]{3}) – .+$/, function (m) { return currencyNames ? m[1] + ' – ' + currencyNames.of(m[1]) : m[0]; }],
    [/^Week of (.+)$/, function (m) { return (es ? 'Semana del ' : 'Uge ') + months(m[1]); }],
    [/^(\d+) lines?$/, function (m) { return m[1] + (es ? ' líneas' : ' linjer'); }],
    [/^(· |✓ )?(\d+) match(es)?$/, function (m) { return (m[1] || '') + m[2] + (es ? ' coincidencias' : ' matches'); }],
    [/^(\d+) groups? captured$/, function (m) { return m[1] + (es ? ' grupos capturados' : ' grupper fanget'); }],
    [/^Match (\d+)$/, function (m) { return (es ? 'Coincidencia ' : 'Match ') + m[1]; }],
    [/^Group (\d+):$/, function (m) { return (es ? 'Grupo ' : 'Gruppe ') + m[1] + ':'; }],
    [/^(\d+) items? left$/, function (m) { return m[1] + (es ? ' pendientes' : ' tilbage'); }],
    [/^Error: (.*)$/, function (m) { return (es ? 'Error: ' : 'Fejl: ') + m[1]; }],
    [/^Invalid JSON: (.*)$/, function (m) { return (es ? 'JSON no válido: ' : 'Ugyldig JSON: ') + m[1]; }],
    [/^SQL Error: (.*)$/, function (m) { return (es ? 'Error de SQL: ' : 'SQL-fejl: ') + m[1]; }],
    [/^(Parse error|Error loading CSV|Error reading PDF|OCR error|Encryption error|Conversion failed): (.*)$/, function (m) { return (es ? 'Error: ' : 'Fejl: ') + m[2]; }],
    [/^Done! Signature added to page (.*)$/, function (m) { return (es ? '¡Listo! Firma añadida a la página ' : 'Færdig! Underskrift tilføjet til side ') + m[1]; }],
    [/^Rendering (\d.*)$/, function (m) { return (es ? 'Generando ' : 'Genererer ') + m[1]; }],
    [/^OCR: page (.*)$/, function (m) { return (es ? 'OCR: página ' : 'OCR: side ') + m[1]; }],
    [/^Loaded: (.*)$/, function (m) { return (es ? 'Cargado: ' : 'Indlæst: ') + m[1]; }],
    [/^Auto-format: (.*)$/, function (m) { return (es ? 'Formato automático: ' : 'Autoformat: ') + m[1]; }],
    [/^Downloaded (\S+) — (\d+) .+$/, function (m) { return es ? m[1] + ' descargado (' + m[2] + ')' : m[1] + ' downloadet (' + m[2] + ')'; }]
  ];

  function translate(text) {
    var key = text.replace(/\s+/g, ' ').trim();
    if (!key) return text;
    var out = Object.prototype.hasOwnProperty.call(MAP, key) ? MAP[key] : null;
    for (var i = 0; out === null && i < RULES.length; i++) {
      var m = key.match(RULES[i][0]);
      if (m) out = RULES[i][1](m);
    }
    if (out === null || out === key) return text;
    return text.match(/^\s*/)[0] + out + text.match(/\s*$/)[0];
  }

  // Typed input and generated output stay exactly as they are.
  var SKIP = 'script,style,textarea,pre,code,[contenteditable],[data-no-i18n]';

  function fixText(node) {
    if (!node.parentElement || node.parentElement.closest(SKIP)) return;
    var next = translate(node.nodeValue);
    if (next !== node.nodeValue) node.nodeValue = next;
  }
  function fixAttributes(el) {
    ['placeholder', 'title', 'aria-label'].forEach(function (name) {
      var value = el.getAttribute(name);
      if (!value) return;
      var next = translate(value);
      if (next !== value) el.setAttribute(name, next);
    });
  }
  function walk(root) {
    if (root.nodeType === 3) { fixText(root); return; }
    if (root.nodeType !== 1) return;
    fixAttributes(root);
    root.querySelectorAll('[placeholder],[title],[aria-label]').forEach(fixAttributes);
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    var node;
    while ((node = walker.nextNode())) fixText(node);
  }

  function start() {
    walk(document.body);
    new MutationObserver(function (changes) {
      changes.forEach(function (change) {
        if (change.type === 'characterData') fixText(change.target);
        else if (change.type === 'attributes') fixAttributes(change.target);
        else change.addedNodes.forEach(walk);
      });
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'title', 'aria-label'] });

    ['alert', 'confirm'].forEach(function (name) {
      var original = window[name];
      window[name] = function (message) { return original.call(window, translate(String(message))); };
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
