// Lee una línea de ingrediente escrita a mano: «200 g de harina, tamizada» → {cantidad: 200, unidad: 'g', nombre: 'harina', nota: 'tamizada'}.
// Misma lógica que el extractor del servidor (apps-script/prueba-tecnica/Importar.gs), sin IA.

const UNIDADES = [
  ['kg', /^(kg|kgs|kilo|kilos|kilogramos?)\b\.?/i], ['g', /^(g|gr|grs|gramos?)\b\.?/i], ['mg', /^(mg|miligramos?)\b\.?/i],
  ['l', /^(l|lt|litros?)\b\.?/i], ['ml', /^(ml|mililitros?)\b\.?/i], ['cl', /^(cl|centilitros?)\b\.?/i], ['dl', /^(dl|decilitros?)\b\.?/i],
  ['cucharada', /^(cucharadas?|cda|cdas|c\/s|tbsp)\b\.?/i], ['cucharadita', /^(cucharaditas?|cdta|cdtas|cdita|c\/p|tsp)\b\.?/i],
  ['taza', /^(tazas?)\b\.?/i], ['vaso', /^(vasos?)\b/i], ['pizca', /^(pizcas?)\b/i], ['diente', /^(dientes?)\b/i], ['lata', /^(latas?)\b/i],
  ['sobre', /^(sobres?)\b/i], ['manojo', /^(manojos?)\b/i], ['rama', /^(ramas?|ramitas?)\b/i], ['hoja', /^(hojas?)\b/i],
  ['loncha', /^(lonchas?)\b/i], ['rebanada', /^(rebanadas?)\b/i], ['puñado', /^(puñados?)\b/i], ['chorro', /^(chorros?|chorrito)\b/i]
];
const FRACCIONES = { '½': 0.5, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 0.25, '¾': 0.75, '⅛': 0.125 };

function leerCantidad(t) {
  const m = /^\s*(\d+(?:[.,]\d+)?)?(?:\s*([½⅓⅔¼¾⅛]))?(?:\s+(\d+)\/(\d+)|\/(\d+))?(?:\s*(?:-|–|a)\s*(\d+(?:[.,]\d+)?))?/.exec(t);
  if (!m || (!m[1] && !m[2])) return null;
  let v = 0;
  if (m[1] && m[5]) v = parseFloat(m[1]) / parseFloat(m[5]);
  else {
    if (m[1]) v += parseFloat(m[1].replace(',', '.'));
    if (m[2]) v += FRACCIONES[m[2]];
    if (m[3] && m[4] && Number(m[4]) !== 0) v += Number(m[3]) / Number(m[4]);
  }
  if (!isFinite(v) || v <= 0) return null;
  return { valor: Math.round(v * 1000) / 1000, max: m[6] ? parseFloat(m[6].replace(',', '.')) : null, largo: m[0].length };
}

export function leerIngrediente(texto) {
  const original = String(texto || '').replace(/\s+/g, ' ').trim();
  let t = original;
  const r = { texto: original, cantidad: null, cantidad_max: null, unidad: '', nombre: original, nota: '', al_gusto: false, opcional: false };
  if (!t) return r;
  if (/\b(al gusto|c\.?\s?s\.?|cantidad suficiente|a gusto)\b/i.test(t)) { r.al_gusto = true; t = t.replace(/[,(]?\s*\b(al gusto|cantidad suficiente|a gusto)\b\)?/i, '').trim(); }
  if (/\(opcional\)|\bopcional\b/i.test(t)) { r.opcional = true; t = t.replace(/[,(]?\s*\bopcional\b\)?/i, '').trim(); }
  const n = leerCantidad(t);
  if (n) {
    r.cantidad = n.valor; r.cantidad_max = n.max;
    t = t.slice(n.largo).trim();
    for (const [u, re] of UNIDADES) { const m = re.exec(t); if (m) { r.unidad = u; t = t.slice(m[0].length).trim(); break; } }
    t = t.replace(/^de\s+/i, '');
  }
  const mNota = /^(.*?)\s*[,(]\s*(.+?)\)?\s*$/.exec(t);
  if (mNota && mNota[1].length > 1) { r.nombre = mNota[1].trim(); r.nota = mNota[2].trim(); } else r.nombre = t.trim();
  if (!r.nombre) r.nombre = original;
  return r;
}

/** Línea legible a partir de un ingrediente guardado (para editarlo). */
export function textoIngrediente(i) {
  if (i.cantidad_texto) return i.cantidad_texto;
  const num = i.cantidad !== null && i.cantidad !== undefined && i.cantidad !== '' ? String(i.cantidad).replace('.', ',') + (i.cantidad_max ? '-' + i.cantidad_max : '') : '';
  const cab = [num, i.unidad && i.unidad !== 'unidad' ? i.unidad : ''].filter(Boolean).join(' ');
  let t = cab ? `${cab}${i.unidad && i.unidad !== 'unidad' ? ' de' : ''} ${i.nombre}` : i.nombre;
  if (i.nota) t += `, ${i.nota}`;
  if (i.al_gusto) t += ' al gusto';
  if (i.opcional) t += ' (opcional)';
  return t;
}
