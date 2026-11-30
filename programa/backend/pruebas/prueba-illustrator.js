"use strict";

// ============================================================
// El PDF de las mesas lleva ADENTRO el documento de Illustrator
// (motor/illustrator/documentoAi.js), para que Illustrator lo abra como suyo:
// RGB, una mesa con nombre por página, trazados limpios. Acá se revisa lo
// que Illustrator necesita encontrar; que Illustrator lo abra bien se probó
// a mano contra Illustrator 2026 (31.0).

import zlib from 'node:zlib';
import { PDFDocument, PDFName } from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { armarMesas } from '../src/motor/mesas.js';
import { generarPdfPaginas } from '../src/motor/exportarPdf.js';
import { conDocumentoIllustrator, documentoAiDePdf, textoDePartes } from '../src/motor/illustrator/documentoAi.js';
import { ajustarTextosDePiezas } from '../src/motor/ajusteTexto.js';
import { arteNativoDe, moverArte, escalarEstilo } from '../src/motor/illustrator/arteNativo.js';
import { obtenerMedidor, bytesDeFuente } from '../src/motor/medidorFuentes.js';
import fontkit from '@pdf-lib/fontkit';

// Un color como lo escribe Illustrator: C M Y K R G B, de 0 a 1.
function colorAiDe(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const k = 1 - Math.max(r, g, b);
  const red = (v) => String(Math.round(v * 10000) / 10000);
  return [(1 - r - k) / (1 - k), (1 - g - k) / (1 - k), (1 - b - k) / (1 - k), k, r, g, b].map(red).join(' ');
}

let fallos = 0, pasadas = 0;
function comprobar(desc, cond, detalle) {
  if (cond) { pasadas++; console.log('  ✓ ' + desc); }
  else { fallos++; console.log('  ✗ ' + desc + (detalle ? '\n      ' + detalle : '')); }
}

// Una imagen PNG chiquita con transparencia, hecha acá (2×1: opaca y medio transparente).
function png2x1() {
  const crc = (b) => {
    let c; const t = [];
    for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    c = 0xffffffff; for (const x of b) c = t[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0;
  };
  const trozo = (tipo, d) => {
    const l = Buffer.alloc(4); l.writeUInt32BE(d.length);
    const td = Buffer.concat([Buffer.from(tipo), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
    return Buffer.concat([l, td, c]);
  };
  const cab = Buffer.alloc(13); cab.writeUInt32BE(2, 0); cab.writeUInt32BE(1, 4); cab[8] = 8; cab[9] = 6;
  const filas = Buffer.from([0, 255, 0, 0, 255, 0, 0, 255, 128]);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo('IHDR', cab), trozo('IDAT', zlib.deflateSync(filas)), trozo('IEND', Buffer.alloc(0))]);
}

const cuadro = (w, h) => [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }];
// Un molde con forma (una esquina cortada): ahí el diseño sí se recorta.
const conForma = (w, h) => [{ x: 0, y: 0 }, { x: w - 10, y: 0 }, { x: w, y: 10 }, { x: w, y: h }, { x: 0, y: h }];
const piezas = [
  { piezaId: 'Delantero', talla: 'M', anchoCm: 50, altoCm: 70, contornoCm: conForma(50, 70), piquetesCm: [{ x: 25, y: 0, ancho_cm: 0, alto_cm: 1 }],
    fondo: { tipo: 'solido', color1: '#6d1d1d' }, imagenDataUrl: 'data:image/png;base64,' + png2x1().toString('base64'), textos: [], imagenes: [] },
  { piezaId: 'Puño', talla: 'M', anchoCm: 30, altoCm: 6, contornoCm: cuadro(30, 6), piquetesCm: [],
    fondo: { tipo: 'degradado', color1: '#ffe100', color2: '#1d2a6b', anguloGrados: 90 }, textos: [], imagenes: [] },
];
const mesas = armarMesas(piezas);
const base = await generarPdfPaginas(mesas);
const nombres = mesas.map((m) => m.nombre);
const bytes = await conDocumentoIllustrator(base, { nombresDeMesas: nombres, titulo: 'Titular M' });

console.log('\n--- Lo que busca Illustrator en el PDF ---');
const doc = await PDFDocument.load(bytes, { updateMetadata: false });
const paginas = doc.getPages();
const info = paginas.map((p) => doc.context.lookup(p.node.get(PDFName.of('PieceInfo'))));
comprobar('cada página lleva sus datos de Illustrator', info.every((i) => i && i.get(PDFName.of('Illustrator'))));
const ill = doc.context.lookup(info[0].get(PDFName.of('Illustrator')));
comprobar('la fecha de la página coincide con la de los datos (si no, Illustrator los ignora)',
  paginas.every((p) => String(p.node.get(PDFName.of('LastModified'))) === String(ill.get(PDFName.of('LastModified')))));
const privado = doc.context.lookup(ill.get(PDFName.of('Private')));
const bloques = Number(String(privado.get(PDFName.of('NumBlock'))));
let comprimido = Buffer.alloc(0);
for (let i = 1; i <= bloques; i++) comprimido = Buffer.concat([comprimido, Buffer.from(doc.context.lookup(privado.get(PDFName.of('AIPDFPrivateData' + i))).getContents())]);
comprobar('el documento va comprimido como lo guarda Illustrator 2026 (Zstandard)', comprimido.subarray(0, 20).toString('latin1') === '%AI24_ZStandard_Data');
const ai = zlib.zstdDecompressSync(comprimido.subarray(20)).toString('latin1');
comprobar('es un documento .ai', ai.startsWith('%!PS-Adobe-3.0') && ai.includes('%AI5_FileFormat 14.0') && ai.trimEnd().endsWith('%%EOF'));
comprobar('documento RGB', ai.includes('%AI9_ColorModel: 1'));
const mesasAi = [...ai.matchAll(/%_\(([^)]*)\) \/UnicodeString \(Name\) ,/g)].map((m) => Buffer.from(m[1], 'latin1').toString('utf8'));
comprobar('una mesa de trabajo por página, con su nombre (acentos incluidos)', mesasAi.join('|') === nombres.join('|'), mesasAi.join('|'));
comprobar('cuenta de mesas', ai.includes('%_2 /Int (LastArtboardID) ,'));
const meta = Buffer.from(doc.context.lookup(privado.get(PDFName.of('AIMetaData'))).getContents()).toString('latin1');
comprobar('los metadatos son la cabecera del documento', ai.startsWith(meta) && meta.trimEnd().endsWith('%%EndComments'));

console.log('\n--- Los objetos ---');
comprobar('fondo sólido: el color en RGB', ai.includes(' 0.4275 0.1137 0.1137 Xa'));
comprobar('degradado: definido y aplicado como degradado de Illustrator', /%AI5_BeginGradient: \(Degradado UNIFLOW 1\)/.test(ai) && /\n1 \(Degradado UNIFLOW 1\) 0 0 0 1 .* 1 Bg\n/.test(ai));
const raster = ai.match(/\[ [^\]]+ \] 2 1 0 Xh\n\[ [^\]]+ \] 0 0 2 1 2 1 8 3 1 17 1 0 4 4 0 0\n%%BeginData: 10\nXI\n([\s\S]{8})%%EndData/);
comprobar('la imagen va incrustada con su transparencia aparte', raster && raster[1] === '\xff\x00\x00\x00\x00\xff\xff\x80', raster ? JSON.stringify(raster[1]) : 'sin imagen');
comprobar('la imagen va recortada a la forma de la pieza (una sola máscara)', (ai.match(/\nq\n/g) || []).length === 1 && /\nh\nW\nn\nQ\n/.test(ai));
comprobar('los trazados cerrados repiten el primer punto (así los cierra Illustrator)', /\n(-?[\d.]+ -?[\d.]+) m\n(?:-?[\d.]+ -?[\d.]+ L\n)+\1 L\nf\n/.test(ai));
comprobar('cada mesa es un grupo', (ai.match(/\nu\n/g) || []).length === 2 && (ai.match(/\nU\n/g) || []).length === 2);

console.log('\n--- Máscaras: solo las que recortan ---');
{
  // El mismo diseño sobre un molde rectangular del tamaño de la imagen: el
  // recorte no corta nada, así que no va.
  const rect = armarMesas([{ ...piezas[0], contornoCm: cuadro(50, 70) }]);
  const t = textoDePartes(await documentoAiDePdf(await generarPdfPaginas(rect)));
  const capa = t.slice(t.indexOf('%AI5_BeginLayer'));
  comprobar('un recorte que no corta nada no se escribe', !/\nq\n/.test(capa) && /\nXI\n/.test(capa));
}

console.log('\n--- Texto editable, con la fuente por su nombre real ---');
{
  const conTexto = await ajustarTextosDePiezas([{
    ...piezas[1], fondo: { tipo: 'solido', color1: '#ffffff' }, anchoCm: 40, altoCm: 20, contornoCm: cuadro(40, 20),
    textos: [{ modo: 'llenar', texto: 'Pérez (10)', anchoCm: 30, altoCm: 5, cxCm: 20, cyCm: 10, colorHex: '#123456', rotacionGrados: 0, alineacion: 'centro', espaciadoMil: 0, contorno: { grosorCm: 0.2, colorHex: '#ff0000' } }],
  }], obtenerMedidor);
  const pdfTexto = await generarPdfPaginas(armarMesas(conTexto));
  const docTexto = await PDFDocument.load(pdfTexto);
  const nombresFuentes = [];
  docTexto.context.enumerateIndirectObjects().forEach(([, o]) => {
    const tipo = o.get?.(PDFName.of('Type'));
    if (String(tipo) === '/Font' && o.get(PDFName.of('BaseFont'))) nombresFuentes.push(String(o.get(PDFName.of('BaseFont'))));
  });
  const real = '/' + fontkit.create(await bytesDeFuente(null)).postscriptName;
  comprobar('la fuente va con su nombre PostScript real, sin el número que agrega pdf-lib', nombresFuentes.includes(real), nombresFuentes.join(' '));
  const t = textoDePartes(await documentoAiDePdf(pdfTexto));
  const capa = t.slice(t.indexOf('%AI5_BeginLayer'));
  comprobar('el texto va como texto de Illustrator (contorno detrás + relleno), no como trazados', (capa.match(/\/AI11Text :/g) || []).length === 2);
  comprobar('va el documento de texto de Illustrator', t.includes('%AI11_BeginTextDocument') && t.includes(' /RulerOrigin ,'));
  comprobar('sus colores, como estilos con nombre', (t.match(/\/KnownStyle :\n\(Anon [A-Za-z0-9+/=]+\) \/Name ,\n\/SimpleStyle :/g) || []).length === 2 &&
    t.includes(colorAiDe('#123456') + ' Xa') && t.includes(colorAiDe('#ff0000') + ' Xa'));
}

console.log('\n--- Fuente con espacios en su nombre (la OP 8003: "Barcelona 2013 By HD") ---');
{
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const f = await pdf.embedFont(await bytesDeFuente(null), { customName: 'Mi Fuente 2013 By HD' });
  pdf.addPage([300, 200]).drawText('PEREZ 10', { x: 20, y: 80, size: 30, font: f });
  const t = textoDePartes(await documentoAiDePdf(await pdf.save()));
  comprobar('el texto sigue editable (no se pasa a contornos)', (t.slice(t.indexOf('%AI5_BeginLayer')).match(/\/AI11Text :/g) || []).length === 1);
  // El documento de texto (ASCII85): la fuente con el nombre que le da Adobe.
  const desde = t.indexOf('/AI11TextDocument : /ASCII85Decode ,');
  let a85 = '';
  for (const l of t.slice(desde).split('\n').slice(1)) { if (!l.startsWith('%')) break; a85 += l.slice(1); if (l.includes('~>')) break; }
  a85 = a85.replace(/^%_/, '').replace(/~>.*$/, '').replace(/\s/g, '');
  const bytes = [];
  for (let i = 0; i < a85.length;) {
    if (a85[i] === 'z') { bytes.push(0, 0, 0, 0); i++; continue; }
    const grupo = a85.slice(i, i + 5); i += 5;
    const pad = 5 - grupo.length;
    let v = 0;
    for (const c of grupo.padEnd(5, 'u')) v = v * 85 + (c.charCodeAt(0) - 33);
    bytes.push(...[v >>> 24, (v >>> 16) & 255, (v >>> 8) & 255, v & 255].slice(0, 4 - pad));
  }
  const doc = Buffer.from(bytes).toString('latin1');
  const utf16 = (s) => Buffer.from(s, 'utf16le').swap16().toString('latin1');
  comprobar('la fuente va como la conoce Illustrator: con guiones en vez de espacios ("Barcelona-2013-By-HD")',
    doc.includes(utf16('Mi-Fuente-2013-By-HD')) && !doc.includes(utf16('Mi Fuente 2013')), doc.length + ' bytes');
}
{
  const { nombreAdobe } = await import('../src/motor/exportarPdf.js');
  comprobar('en el PDF también va con guiones', nombreAdobe('Barcelona 2013 By HD') === 'Barcelona-2013-By-HD' && nombreAdobe('Roboto-Bold') === 'Roboto-Bold');
}

console.log('\n--- Máscara de opacidad y modo Multiplicar (la trama de la OP 8003) ---');
{
  // Fondo azul; encima un cuadrado rojo en Multiplicar con una máscara de
  // luminosidad pareja: negro y encima blanco al 25 % → deja ver el 25 %.
  const pdf = await PDFDocument.create();
  const ctx = pdf.context;
  const gsMascara = ctx.register(ctx.obj({ Type: 'ExtGState', ca: 0.25, CA: 0.25 }));
  const forma = ctx.register(ctx.stream('0 g 0 0 300 200 re f /A gs 1 g 0 0 300 200 re f', {
    Type: 'XObject', Subtype: 'Form', BBox: [0, 0, 300, 200],
    Group: { Type: 'Group', S: 'Transparency', CS: 'DeviceRGB' }, Resources: { ExtGState: { A: gsMascara } },
  }));
  const gs = ctx.register(ctx.obj({ Type: 'ExtGState', BM: 'Multiply', SMask: { Type: 'Mask', S: 'Luminosity', G: forma } }));
  const pagina = pdf.addPage([300, 200]);
  pagina.node.setExtGState(PDFName.of('M'), gs);
  const contenido = ctx.register(ctx.stream('0 0 1 rg 0 0 300 200 re f q /M gs 1 0 0 rg 10 10 100 100 re f Q 0 1 0 rg 200 10 50 50 re f'));
  pagina.node.set(PDFName.of('Contents'), contenido);
  const t = textoDePartes(await documentoAiDePdf(await pdf.save()));
  const capa = t.slice(t.indexOf('%AI5_BeginLayer'));
  // El dibujo de la máscara va SOLO adentro de su diccionario (comentado), no como arte.
  const arte = capa.split('\n').filter((l) => !l.startsWith('%_')).join('\n');
  const dic = capa.slice(capa.indexOf('%_/Mask :'), capa.indexOf('(AI9_Mask)'));
  const rojo = arte.indexOf(colorAiDe('#ff0000') + ' Xa');
  comprobar('el dibujo de la máscara no aparece como arte (antes: un rectángulo negro encima)', !arte.includes('0 0 0 1 0 0 0 Xa') && !arte.includes('0 0 0 0 1 1 1 Xa'));
  comprobar('lo enmascarado: en Multiplicar, opacidad 100 %, en un grupo con máscara de opacidad', /\n1 1 0 0 0 Xy\n/.test(arte) && rojo > 0 && capa.includes('(AI9_Mask)'));
  comprobar('la máscara de Illustrator: negro y encima blanco al 25 %, recortando', dic.includes('%_0 0 0 1 0 0 0 Xa') && dic.includes('%_0 0 0 0 1 1 1 Xa') && /%_0 0\.25 0 0 0 Xy/.test(dic) && dic.includes('%_1 /Bool (Clipping)'));
  const grupo = arte.slice(arte.lastIndexOf('\nu\n', rojo), arte.indexOf('\nU\n', rojo));
  comprobar('el grupo enmascarado tiene solo lo rojo (no el fondo azul ni lo verde)', grupo.includes(colorAiDe('#ff0000')) && !grupo.includes(colorAiDe('#0000ff') + ' Xa') && !grupo.includes(colorAiDe('#00ff00') + ' Xa'));
  comprobar('lo de antes y lo de después, normales', (arte.match(/\n0 1 0 0 0 Xy\n/g) || []).length === 2);
}

console.log('\n--- Opacidad sola de un grupo (la opacidad afuera, adentro vuelve a 100 %) ---');
{
  const pdf = await PDFDocument.create();
  const ctx = pdf.context;
  const normal = ctx.register(ctx.obj({ Type: 'ExtGState', ca: 1, CA: 1, BM: 'Normal', SMask: 'None' }));
  const forma = ctx.register(ctx.stream('/N gs 1 0 0 rg 10 10 100 100 re f 0 1 0 rg 50 50 100 100 re f', {
    Type: 'XObject', Subtype: 'Form', BBox: [0, 0, 300, 200], Group: { Type: 'Group', S: 'Transparency' }, Resources: { ExtGState: { N: normal } },
  }));
  const gs = ctx.register(ctx.obj({ Type: 'ExtGState', ca: 0.3, CA: 0.3 }));
  const pagina = pdf.addPage([300, 200]);
  pagina.node.setExtGState(PDFName.of('A'), gs);
  pagina.node.setXObject(PDFName.of('F'), forma);
  pagina.node.set(PDFName.of('Contents'), ctx.register(ctx.stream('q /A gs /F Do Q 0 0 1 rg 200 10 50 50 re f')));
  const t = textoDePartes(await documentoAiDePdf(await pdf.save()));
  const capa = t.slice(t.indexOf('%AI5_BeginLayer'));
  const rojo = capa.indexOf(colorAiDe('#ff0000') + ' Xa');
  const inicio = capa.lastIndexOf('\nu\n', rojo);
  const fin = capa.indexOf('\nU\n', rojo);
  const grupo = capa.slice(inicio, fin);
  comprobar('lo de adentro, en un grupo (rojo y verde, no el azul)', inicio > 0 && grupo.includes(colorAiDe('#00ff00') + ' Xa') && !grupo.includes(colorAiDe('#0000ff') + ' Xa'));
  // Al final del grupo, ANTES de su "U" (después, Illustrator abre el archivo como PDF).
  comprobar('el grupo con opacidad 30 % (al final, antes de cerrarlo, como Illustrator)', grupo.endsWith('\n0 0.3 0 0 0 Xy\n0 J 0 j 1 w 10 M []0 d0 XR\n0 0 Xd\n6 () XW') && !capa.slice(fin, fin + 12).includes('Xy'));
  comprobar('cada objeto, al 100 % (no 30 % dos veces)', !/0 0\.09 0 0 0 Xy/.test(capa) && (grupo.match(/\n0 1 0 0 0 Xy\n/g) || []).length === 2);
  comprobar('lo de después, normal', /\n0 1 0 0 0 Xy\n/.test(capa.slice(capa.indexOf(colorAiDe('#0000ff') + ' Xa'))));
}

console.log('\n--- Arte original de Illustrator (efectos vivos) ---');
{
  // Un .ai mínimo: una mesa de 100 × 50 en (1000, 2000), un trazado normal
  // y otro "para versiones nuevas" (%_) con un estilo de desenfoque.
  const ai = [
    '%!PS-Adobe-3.0 ', '%AI3_Cropmarks: 1000 2000 1100 2050', '%%EndComments', '%%BeginSetup',
    '%AI5_Begin_NonPrinting', 'Np', '%AI9_BeginArtStyles',
    '/KnownStyle :', '(Anon prueba=) /Name ,', '/ActiveStyle :', '(Adobe PSL Gaussian Blur) 1 0 /Filter ,', '10 /Real (blur) ,', '0 J 0 j 2 w 10 M []0 d\r0 XR', ';',
    '%AI9_EndArtStyles', '%AI5_End_NonPrinting--', '%%EndSetup',
    '%AI5_BeginLayer', '1 1 1 1 0 0 1 0 79 128 255 0 50 0 Lb', '(Capa 1) Ln', '0 A', '0 Xw',
    '0 O', '0 J 0 j 1 w 10 M []0 d\r0 XR', '1000 2000 m', '1100 2000 L', '1100 2050 L', '1000 2000 L', 'f',
    '%_1050 2025 m', '%_1060 2025 1070 2030 1080 2040 c', '%_n', '%_0 (Anon prueba=) XW',
    'LB', '%AI5_EndLayer--', '%%PageTrailer', '%%Trailer', '%%EOF', '',
  ].join('\r\n');
  const nativo = arteNativoDe(ai);
  comprobar('lee el arte de la capa y su estilo (con saltos de Windows)', nativo && nativo.lineas.length === 11 && nativo.estilos.has('Anon prueba='), nativo && nativo.lineas.length);
  comprobar('la mesa del diseño', nativo && nativo.cajaMesa.x0 === 1000 && nativo.cajaMesa.y1 === 2050);
  // A la mitad de tamaño, con su esquina en (10, 20).
  const T = [0.5, 0, 0, 0.5, 10 - 500, 20 - 1000];
  const lineas = moverArte(nativo, T, (nombre) => nombre + ' escalado');
  comprobar('mueve y escala los trazados', lineas.includes('10 20 m') && lineas.includes('60 20 L'), lineas.join(' | '));
  comprobar('también los de "%_" (los objetos con efectos)', lineas.includes('%_35 32.5 m') && lineas.includes('%_40 32.5 45 35 50 40 c'));
  comprobar('el grosor del trazo, a la mitad', lineas.some((l) => l.startsWith('0 J 0 j 0.5 w')));
  comprobar('el objeto usa el estilo escalado', lineas.includes('%_0 (Anon prueba= escalado) XW'));
  const escalado = escalarEstilo(nativo.estilos.get('Anon prueba='), 'Anon nuevo=', 0.5);
  comprobar('el desenfoque del estilo, a la mitad (como "Escalar trazos y efectos")', escalado[0].startsWith('(Anon nuevo=)') && escalado.includes('5 /Real (blur) ,') && escalado.some((l) => l.includes(' 1 w ')));
  comprobar('con texto vivo no se usa (se traduce el PDF como siempre)', arteNativoDe(ai.replace('%_n', '/AI11Text :')) === null);
  // Una forma viva (rectángulo con centro y medidas): sus parámetros no se
  // mueven con el trazado, así que se sacan y queda un trazado común.
  const conForma = arteNativoDe(ai.replace('f\r\n%_1050', 'f\r\n%_/ArtDictionary :\r\n%_/Dictionary :\r\n%_1050 /Real (ai::Rectangle::CenterX) ,\r\n%_; (ai::LiveShape) ,\r\n%_;\r\n%_\r\n%_1050'));
  comprobar('las formas vivas quedan como trazado común', conForma && conForma.lineas.length === 11 && !conForma.lineas.some((l) => typeof l === 'string' && l.includes('LiveShape')));

  // De punta a punta: un diseño que es un PDF de Illustrator (uno de los
  // nuestros, con su copia editable) puesto como arte de una pieza.
  const disenoBase = await generarPdfPaginas(armarMesas([{ ...piezas[1], piezaId: 'Arte', fondo: { tipo: 'solido', color1: '#13579b' }, anchoCm: 20, altoCm: 10, contornoCm: cuadro(20, 10) }]));
  const diseno = await conDocumentoIllustrator(disenoBase, { nombresDeMesas: ['Arte'] });
  const conArte = [{ ...piezas[0], fondo: null, imagenDataUrl: 'data:application/pdf;base64,' + Buffer.from(diseno).toString('base64') }];
  const artesNativos = [];
  const pdfConArte = await generarPdfPaginas(armarMesas(conArte), { artesNativos });
  comprobar('el exportador guarda el original del arte', artesNativos.length === 1 && artesNativos[0].length === 1 && artesNativos[0][0]?.lineas.length > 0);
  const conOriginal = textoDePartes(await documentoAiDePdf(pdfConArte, { artesNativos }));
  const traducido = textoDePartes(await documentoAiDePdf(pdfConArte));
  const azul = ' 0.0745 0.3412 0.6078 Xa';
  comprobar('el documento de Illustrator lleva el arte original (y no su traducción)', conOriginal.includes(azul) && conOriginal.split(azul).length === traducido.split(azul).length);
}

console.log('\n--- Contorno láser con el trazo alineado por fuera ---');
{
  const conCorte = armarMesas([{ ...piezas[1], fondo: null, anchoCm: 10, altoCm: 6, contornoCm: cuadro(10, 6),
    bordeContraste: { activo: true, colorHex: '#ff0000', grosorCm: 0.5, desplazamientoCm: 0.1 } }]);
  const cortesLaser = [];
  const pdfCorte = await generarPdfPaginas(conCorte, { cortesLaser });
  const corte = cortesLaser[0]?.[0];
  // Mesa de 12 × 8 cm, pieza a 1 cm del borde: el corte, 1 mm afuera de la pieza.
  const xs = corte ? corte.puntos.map((q) => q.x / 28.3465) : [];
  comprobar('el exportador guarda el corte exacto (1 mm afuera de la pieza)', corte && Math.abs(Math.min(...xs) - 0.9) < 1e-3 && Math.abs(Math.max(...xs) - 11.1) < 1e-3, xs.join(','));
  // En el PDF el trazo va medio grosor más afuera (se ve como trazo por fuera).
  const lector = await pdfjs.getDocument({ data: new Uint8Array(pdfCorte), verbosity: 0 }).promise;
  const ops = await (await lector.getPage(1)).getOperatorList();
  const iTrazo = ops.fnArray.findIndex((f, i) => f === pdfjs.OPS.constructPath && ops.argsArray[i][0] === pdfjs.OPS.stroke);
  const datos = Array.from(ops.argsArray[iTrazo][1][0]);
  const xTrazo = datos.filter((_, k) => k % 3 === 1).map((v) => v / 28.3465);
  comprobar('en el PDF, el trazo se dibuja medio grosor más afuera', Math.abs(Math.min(...xTrazo) - 0.65) < 1e-3, xTrazo.join(','));
  const t = textoDePartes(await documentoAiDePdf(pdfCorte, { cortesLaser }));
  comprobar('en Illustrator: estilo de desplazamiento de trazo "Exterior", con su color y grosor',
    t.includes('(Adobe Stroke Offset) 1 0 /Filter ,') && t.includes('(Exterior) /UnicodeString (DisplayString) ,') &&
      t.includes('0 1 1 0 1 0 0 XA') && t.includes(' 14.1733 w 10 M'));
  const nombre = t.match(/\n1 \((Anon [^)]+)\) XW\n/);
  // El corte, 1 mm afuera de la pieza (que está a 1 cm del borde de la mesa): 0,9 cm = 25,5118 pt.
  comprobar('el objeto del corte usa ese estilo, sobre el trazado exacto', nombre && t.includes('(' + nombre[1] + ') /Name ,') && /\n%_25\.511\d -?[\d.]+ L\n/.test(t), nombre && nombre[1]);
}

console.log('\n--- El PDF sigue siendo el mismo para todo lo demás ---');
const lector = await pdfjs.getDocument({ data: new Uint8Array(bytes), verbosity: 0 }).promise;
comprobar('mismas páginas', lector.numPages === 2);
const [ops1, ops2] = await Promise.all([1, 2].map(async (n) => (await (await pdfjs.getDocument({ data: new Uint8Array(n === 1 ? base : bytes), verbosity: 0 }).promise).getPage(1)).getOperatorList()));
comprobar('mismo dibujo', ops1.fnArray.join() === ops2.fnArray.join());

console.log('\n--- Muchas mesas: en filas, sin salirse del lienzo ---');
{
  const muchas = armarMesas(Array.from({ length: 12 }, (_, i) => ({ ...piezas[1], piezaId: 'P' + i, fondo: null, imagenDataUrl: null, anchoCm: 80, altoCm: 90, contornoCm: cuadro(80, 90) })));
  const texto = textoDePartes(await documentoAiDePdf(await generarPdfPaginas(muchas)));
  const puntos = [...texto.matchAll(/%_(-?[\d.]+) (-?[\d.]+) \/RealPointRelToROrigin/g)].map((m) => [Number(m[1]), Number(m[2])]);
  const xs = puntos.map((p) => p[0]), ys = puntos.map((p) => p[1]);
  comprobar('todas entran en el lienzo de Illustrator (16383 pt)', Math.max(...xs) - Math.min(...xs) < 16000 && Math.max(...ys) - Math.min(...ys) < 16000,
    (Math.max(...xs) - Math.min(...xs)) + ' × ' + (Math.max(...ys) - Math.min(...ys)));
  comprobar('más de una fila', new Set(ys.filter((_, i) => i % 2 === 1)).size > 1);
  // Posición en el lienzo (0 a 16383, Y hacia abajo): el "origen de regla"
  // de cada mesa es su esquina superior izquierda ahí; con su tamaño, la
  // mesa entera tiene que caer adentro.
  const origenes = [...texto.matchAll(/%_(-?[\d.]+) (-?[\d.]+) \/RealPoint\n%_ \(RulerOrigin\)/g)].map((m) => [Number(m[1]), Number(m[2])]);
  const dentro = origenes.every(([x, y], i) => {
    const [x2, y2] = puntos[i * 2], [x1, y1] = puntos[i * 2 + 1];
    return x >= 0 && y >= 0 && x + (x2 - x1) <= 16383 && y + (y1 - y2) <= 16383;
  });
  comprobar('ninguna mesa se sale del área de dibujo', origenes.length === 12 && dentro, JSON.stringify(origenes.slice(0, 3)));
}

console.log('\n' + pasadas + ' pasadas, ' + fallos + ' fallos');
process.exit(fallos ? 1 : 0);
