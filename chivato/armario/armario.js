/*
 * Armario: qué armaduras tienes, a cuántas estrellas están y qué te falta para acabarlas (BOTW).
 * Va aparte del resto de la app y se engancha a ella por tres sitios: añade una pestaña al panel,
 * un botón flotante para abrirla y usa el buscador del mapa cuando tocas un material.
 */
import { SETS, MATS } from './datos.js';

const KEY = 'chivato.armario.v1';
const $ = (s, r = document) => r.querySelector(s);
const fmt = (n) => n.toLocaleString('es-ES');
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const movil = () => !matchMedia('(min-width: 900px)').matches;

/* ---------- Estado ---------- */

// Nivel de cada pieza: -1 no la tengo, 0 a 4 estrellas. Punto de partida: lo que tiene Álvaro a 29-12-2026.
const INICIO = {
  caballero: [3, 3, 3], orni: [4, 3, 3], aislante: [3, 3, 2], ignifugo: [2, 2, 2], zora: [2, 2, 1],
  barbaro: [1, 0, 0], hyliano: [4, 4, 4], sigilo: [4, 4, 4], gerudo: [0, 0, 0],
};
const PIEZAS = SETS.flatMap((s) => s.p.map((p) => ({ ...p, set: s })));
const porId = new Map(PIEZAS.map((p) => [p.id, p]));

function cargar() {
  let g = null;
  try { g = JSON.parse(localStorage.getItem(KEY)); } catch { /* sin datos guardados */ }
  const niveles = {};
  for (const s of SETS) s.p.forEach((p, i) => { niveles[p.id] = g?.niveles?.[p.id] ?? INICIO[s.id]?.[i] ?? -1; });
  return { niveles, tengo: g?.tengo ?? {}, joyas: g?.joyas ?? false, solo: g?.solo ?? false, vista: g?.vista ?? 'arm' };
}
const st = cargar();
function guardar() {
  try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { avisar('No se ha podido guardar en este dispositivo.'); }
}

/* ---------- Cuentas ---------- */

const GRUPOS = { min: 'Minerales', gua: 'Piezas de guardián', mon: 'Monstruos', dra: 'Dragones', nat: 'Bichos, plantas y pesca' };

/** Materiales que faltan de una pieza desde su nivel hasta `hasta` (incluye comprarla si no la tienes). */
function falta(p, desde = st.niveles[p.id], hasta = 4) {
  const m = new Map();
  const suma = (l) => l.forEach(([id, n]) => m.set(id, (m.get(id) ?? 0) + n));
  if (desde < 0 && p.c) suma(p.c.m);
  p.lv.slice(Math.max(0, desde), hasta).forEach(suma);
  return m;
}
function faltaSet(s) {
  const m = new Map();
  for (const p of s.p) for (const [id, n] of falta(p)) m.set(id, (m.get(id) ?? 0) + n);
  return m;
}
const cuenta = (s) => s.g === 'set' || (s.g === 'joyas' && st.joyas);
function necesidades(soloMias = st.solo) {
  const m = new Map(); let rupias = 0;
  for (const p of PIEZAS) {
    if (!cuenta(p.set) || (soloMias && st.niveles[p.id] < 0)) continue;
    if (st.niveles[p.id] < 0 && p.c) rupias += p.c.r;
    for (const [id, n] of falta(p)) {
      const e = m.get(id) ?? { n: 0, de: new Map() };
      e.n += n; e.de.set(p.set.n, (e.de.get(p.set.n) ?? 0) + n);
      m.set(id, e);
    }
  }
  return { m, rupias };
}
/** Cosas que merece la pena vender (fuera bichos, plantas y peces, que sirven para cocinar). */
const vendible = (id) => MATS[id].g !== 'nat' && MATS[id].e >= 5;
/** Orden de los materiales: por grupo y, dentro, juntos los que salen del mismo sitio (todo lo de lizalfos, todo lo de Elden…). */
const FAMILIA = ['Bokoblin', 'Moblin', 'Lizalfos', 'Lizalfos ígneo', 'Lizalfos gélido', 'Lizalfos eléctrico', 'Centaleón', 'Hinox', 'Moldora',
  'Keese', 'Keese de fuego', 'Keese de hielo', 'Keese eléctrico', 'Chuchu', 'Chuchu ígneo', 'Chuchu gélido', 'Chuchu eléctrico', 'Octorok pétreo', 'Elden', 'Nayen', 'Faren'];
const NATURA = ['Animal_Insect', 'Item_Mushroom', 'Item_Plant', 'Item_Fruit', 'BeeHome', 'Item_Fish', 'Animal_Fish'];
const clave = (id) => {
  const m = MATS[id];
  const g = Object.keys(GRUPOS).indexOf(m.g);
  const f = m.g === 'nat' ? NATURA.findIndex((x) => id.startsWith(x)) : m.g === 'mon' || m.g === 'dra' ? FAMILIA.indexOf(m.q) : 0;
  return g * 1e6 + f * 1e4 - m.e;
};
const juntos = (a, b) => clave(a) - clave(b) || MATS[a].n.localeCompare(MATS[b].n, 'es');
const completo = (s) => s.p.every((p) => st.niveles[p.id] >= (p.lv.length || 0));
const alguna = (s) => s.p.some((p) => st.niveles[p.id] >= 0);

/* ---------- Pestaña y botón ---------- */

const hoja = $('#sheet'), cuerpo = $('#sheet-body');
const tab = document.createElement('button');
tab.setAttribute('role', 'tab'); tab.dataset.tab = 'armario'; tab.setAttribute('aria-selected', 'false'); tab.textContent = 'Armario';
$('.tabs').append(tab);
const sec = document.createElement('section');
sec.id = 'tab-armario'; sec.className = 'tab'; sec.hidden = true;
$('#card').before(sec);
const fab = document.createElement('button');
fab.className = 'fab'; fab.setAttribute('aria-label', 'Abrir el armario'); fab.title = 'Armario';
fab.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 3 4 5.5l1.2 5L7 10v10.5h10V10l1.8.5 1.2-5L15.5 3a3.5 3.5 0 0 1-7 0z"/><path d="m9.7 14.6 1.7 1.7 3-3.2"/></svg>';
$('.fabs').prepend(fab);

let scroll = 0;
new MutationObserver(() => {
  const abierta = tab.getAttribute('aria-selected') === 'true';
  if (abierta === !sec.hidden) return;
  if (!abierta) scroll = cuerpo.scrollTop;
  sec.hidden = !abierta;
  if (abierta) { pintar(); cuerpo.scrollTop = scroll; }
}).observe(tab, { attributes: true, attributeFilter: ['aria-selected'] });

fab.addEventListener('click', () => {
  const abierta = !sec.hidden && (!movil() || hoja.dataset.state !== 'peek');
  if (abierta) return;
  tab.click();
  if (movil()) hoja.dataset.state = 'full';
});

/* ---------- Ir al mapa ---------- */

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const plano = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
let yendo = false;
async function alMapa(q) {
  if (!q || yendo) return;
  yendo = true;
  nota.classList.remove('on');
  try {
    $('[data-tab="explore"]').click();
    if (movil()) hoja.dataset.state = 'peek';
    for (let i = 0; i < 100 && !window.chivato; i++) await espera(50);
    const app = window.chivato.state;
    if (app.game !== 'botw') { $('#game [data-g="botw"]').click(); await espera(300); }
    if (q[0] === '@') {
      for (let i = 0; i < 40 && !$(`#cats [data-cat="${q.slice(1)}"]`); i++) await espera(100);
      const c = $(`#cats [data-cat="${q.slice(1)}"]`);
      if (c && !c.classList.contains('on')) c.click();
      return;
    }
    // Si ya está puesto en el mapa no lo duplico
    if (app.game === 'botw' && app.blocks.some((b) => plano(b.title) === plano(q))) return;
    const caja = $('#q');
    for (let i = 0; i < 40; i++) { // el catálogo tarda un poco la primera vez
      caja.value = q;
      caja.dispatchEvent(new Event('input', { bubbles: true }));
      await espera(160);
      const n = $('#suggest [data-i]');
      if (n && app.game === 'botw' && (plano(n.innerText).includes(plano(q)))) break;
    }
    caja.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    caja.blur();
  } finally { yendo = false; }
}

/* ---------- Aviso con «Deshacer» ---------- */

const nota = document.createElement('div');
nota.className = 'arm-nota'; nota.setAttribute('role', 'status'); document.body.append(nota);
let tNota = 0;
function avisar(texto, deshacer) {
  nota.innerHTML = `<span>${esc(texto)}</span>${deshacer ? '<button>Deshacer</button>' : ''}`;
  if (deshacer) $('button', nota).onclick = () => { nota.classList.remove('on'); deshacer(); };
  nota.classList.add('on');
  clearTimeout(tNota); tNota = setTimeout(() => nota.classList.remove('on'), deshacer ? 7000 : 3000);
}

/* ---------- Cambiar el nivel de una pieza ---------- */

function poner(id, nivel) {
  const p = porId.get(id), antes = st.niveles[id];
  if (nivel === antes) return;
  const tengoAntes = { ...st.tengo }, pedidos = necesidades(false).m;
  st.niveles[id] = nivel;
  // Al subir se gastan materiales en el juego: los resto de lo que tenías apuntado para que las cuentas cuadren
  const gastado = [];
  if (nivel > antes) for (const [m, n] of falta(p, antes, Math.max(0, nivel))) {
    const hay = st.tengo[m] ?? 0;
    if (!hay) continue;
    const r = Math.min(hay, n);
    st.tengo[m] = hay - r;
    gastado.push(`${MATS[m].n} (${r})`);
  }
  guardar();
  tarjeta(p.set.id); cabecera();
  const ahora = necesidades(false).m;
  const libres = nivel > antes ? [...pedidos.keys()].filter((m) => !ahora.has(m) && vendible(m)).map((m) => MATS[m].n) : [];
  const msj = [gastado.length && `Restado de tu lista: ${gastado.join(', ')}.`, libres.length && `Ya puedes vender: ${libres.join(', ')}.`].filter(Boolean).join(' ');
  if (msj) avisar(msj, () => {
    st.niveles[id] = antes; st.tengo = tengoAntes; guardar(); pintar();
  });
}

/* ---------- Pintar ---------- */

const ESTRELLA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.2 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z"/></svg>';
const PIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6-5.6-6-11a6 6 0 0 1 12 0c0 5.4-6 11-6 11z"/><circle cx="12" cy="10" r="2"/></svg>';
const DONDE = {
  escalada: 'En tres santuarios', desierto: 'Club secreto, 2.400 rupias', luminoso: 'Club secreto, 2.400 rupias y 9 gemas',
  ancestral: 'Laboratorio de Akkala, 6.000 rupias', salvaje: 'Por los 120 santuarios', elegido: 'Te la da Impa', botas: 'Dos misiones de Botenk',
  oscuro: 'Tienda de Kilton', mascaras: 'Tienda de Kilton', sueltas: 'Una misión y la meseta', guardia: 'Solo con el DLC', joyas: 'Joyería de la Ciudadela Gerudo',
};
const abiertas = new Set(), vistas = new Set();

function cabecera() {
  const ps = PIEZAS.filter((p) => p.set.g !== 'joyas' || st.joyas);
  const mej = ps.filter((p) => p.lv.length);
  const tengo = ps.filter((p) => st.niveles[p.id] >= 0).length;
  const est = mej.reduce((a, p) => a + Math.max(0, st.niveles[p.id]), 0);
  const c = $('.arm-cab', sec);
  if (!c) return;
  c.innerHTML = `<p>BOTW <span>·</span> <b>${tengo}</b> de ${ps.length} piezas <span>·</span> <b>${mej.filter((p) => st.niveles[p.id] === 4).length}</b> de ${mej.length} al máximo</p>
    <progress max="${mej.length * 4}" value="${est}" aria-label="Estrellas conseguidas"></progress>`;
}

function htmlTarjeta(s) {
  const ok = completo(s), abierta = abiertas.has(s.id), f = faltaSet(s), mejora = s.p.some((p) => p.lv.length);
  const n = s.p.filter((p) => st.niveles[p.id] >= 0).length;
  const rup = s.p.reduce((a, p) => a + (st.niveles[p.id] < 0 && p.c ? p.c.r : 0), 0);
  const estado = ok ? (mejora ? 'Al máximo' : s.p.length > 1 ? 'Lo tienes entero' : 'La tienes')
    : !n ? DONDE[s.id] ?? 'Por conseguir'
    : n < s.p.length ? `Tienes ${n} de ${s.p.length}`
    : s.p.length === 3 && s.g === 'set' && s.p.every((p) => st.niveles[p.id] >= 2) ? 'Bonus de conjunto activo' : 'A medias';
  const filas = s.p.map((p) => {
    const v = st.niveles[p.id];
    const estrellas = p.lv.map((_, i) => `<button class="arm-e${v > i ? ' on' : ''}" data-pieza="${p.id}" data-n="${i + 1}" aria-pressed="${v > i}" aria-label="${esc(s.n)}, ${esc(p.n)}: ${i + 1} ${i ? 'estrellas' : 'estrella'}">${ESTRELLA}</button>`).join('');
    return `<li class="${v < 0 ? 'no' : ''}"><label><input type="checkbox" data-tengo="${p.id}" ${v >= 0 ? 'checked' : ''}><i></i><span>${esc(p.n)}</span></label>${estrellas && `<div class="arm-es">${estrellas}</div>`}</li>`;
  }).join('');
  const mats = [...f].sort((a, b) => juntos(a[0], b[0])).map(([id, c]) => {
    const hay = Math.min(st.tengo[id] ?? 0, c);
    return `<button class="arm-m${hay >= c ? ' ok' : ''}" ${MATS[id].q ? `data-mapa="${esc(MATS[id].q)}"` : 'disabled'}><b>${hay && hay < c ? `${hay}/${c}` : c}</b> ${esc(MATS[id].n)}</button>`;
  }).join('');
  return `<header data-abre="${s.id}" role="button" tabindex="0" aria-expanded="${abierta}"><div><h3>${esc(s.n)}</h3><p>${estado}</p></div>
      ${ok ? '<svg class="arm-ok" viewBox="0 0 24 24" aria-label="Terminado"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>' : ''}<svg class="arm-fl" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg></header>
    ${abierta ? `${!ok && n < s.p.length && s.como ? `<div class="arm-como"><p>${esc(s.como)}${rup ? ` <b>${fmt(rup)} rupias.</b>` : ''}</p>${s.links.map(([t, q]) => `<button class="arm-lk" data-mapa="${esc(q)}">${PIN}${esc(t)}</button>`).join('')}</div>` : ''}
      <ul>${filas}</ul>${mats ? `<div class="arm-falta"><h4>Falta para el máximo</h4>${mats}</div>` : ''}` : ''}`;
}
function tarjeta(id) {
  const el = $(`[data-set="${id}"]`, sec), s = SETS.find((x) => x.id === id);
  if (el) { el.innerHTML = htmlTarjeta(s); el.classList.toggle('done', completo(s)); }
}

function vistaArmaduras() {
  const g = { medias: [], faltan: [], fijas: [], hechas: [] };
  for (const s of SETS) {
    if (s.g === 'joyas' && !st.joyas) continue;
    (completo(s) ? g.hechas : s.g === 'fija' ? g.fijas : alguna(s) ? g.medias : g.faltan).push(s);
  }
  if (!vistas.size) g.medias.forEach((s) => { abiertas.add(s.id); });
  vistas.add('ya');
  const bloque = (t, l) => l.length ? `<h2>${t}</h2>${l.map((s) => `<article class="block arm-set${completo(s) ? ' done' : ''}" data-set="${s.id}">${htmlTarjeta(s)}</article>`).join('')}` : '';
  return bloque('Mejorando', g.medias) + bloque('Por conseguir', g.faltan) + bloque('No se mejoran', g.fijas) + bloque('Terminadas', g.hechas)
    + `<label class="arm-op"><span><b>Contar también las joyas</b><small>Diademas y pendientes: no dan bonus de conjunto.</small></span><span class="switch"><input type="checkbox" data-op="joyas" ${st.joyas ? 'checked' : ''}><span></span></span></label>`;
}

/** Nombre con el pin pegado a la última palabra, para que no se quede solo en otra línea. */
function conPin(m) {
  const i = m.n.lastIndexOf(' ') + 1;
  return m.q ? `${esc(m.n.slice(0, i))}<span class="arm-np">${esc(m.n.slice(i))}${PIN}</span>` : esc(m.n);
}
function subMat(id, e) {
  // Lo que sobra se cuenta contra TODAS las armaduras, aunque la lista esté filtrada: así no vendes algo que te hará falta
  const hay = st.tengo[id] ?? 0, total = necesidades(false).m.get(id)?.n ?? 0, sobra = hay - total, m = MATS[id];
  if (sobra > 0) return `<em>Te sobran ${fmt(sobra)}${m.e ? `: ${fmt(sobra * m.e)} rupias` : ''}</em>`;
  if (!sobra) return '<em>Ya los tienes todos</em>';
  if (hay >= e.n) return `<em>Completo.</em> Guarda ${total} en total para las que te faltan`;
  return [...e.de].map(([s, n]) => (e.de.size > 1 ? `${s} ${n}` : s)).join(', ');
}
function resumen({ m, rupias }) {
  let venta = 0;
  for (const [id, hay] of Object.entries(st.tengo)) if (MATS[id]) venta += Math.max(0, hay - (m.get(id)?.n ?? 0)) * MATS[id].e;
  return `<div><b>${fmt(rupias)}</b><small>rupias para comprar lo que te falta</small></div><div><b>${fmt(venta)}</b><small>rupias si vendes lo que te sobra</small></div>`;
}
function vistaMateriales() {
  const nec = necesidades();
  let h = `<label class="arm-op"><span><b>Solo las armaduras que tengo</b><small>Quita de la lista lo de las que aún no has conseguido.</small></span><span class="switch"><input type="checkbox" data-op="solo" ${st.solo ? 'checked' : ''}><span></span></span></label>`;
  for (const [g, t] of Object.entries(GRUPOS)) {
    const l = [...nec.m].filter(([id]) => MATS[id].g === g)
      .sort((a, b) => juntos(a[0], b[0]));
    if (!l.length) continue;
    h += `<h2>${t}</h2><ul class="arm-lista">${l.map(([id, e]) => `<li data-mat="${id}" class="${(st.tengo[id] ?? 0) >= e.n ? 'ok' : ''}">
      <button class="arm-n" ${MATS[id].q ? `data-mapa="${esc(MATS[id].q)}"` : 'disabled'}><span>${conPin(MATS[id])}</span><small>${subMat(id, e)}</small></button>
      <div class="arm-c"><button data-mas="-1" aria-label="Quitar uno">−</button><input type="number" inputmode="numeric" min="0" max="999" value="${st.tengo[id] ?? 0}" aria-label="Cuántos tienes de ${esc(MATS[id].n)}"><button data-mas="1" aria-label="Sumar uno">+</button><span>de ${e.n}</span></div></li>`).join('')}</ul>`;
  }
  return h;
}

function filaVenta(id, texto, ok) {
  const m = MATS[id];
  return `<li class="${ok ? 'ok' : ''}"><div class="arm-n"><span>${esc(m.n)}</span><small>${texto}</small></div><b class="arm-pr">${fmt(m.e)}</b></li>`;
}
/** Qué se puede vender ya. Se cuenta siempre con todas las armaduras, tengas o no la pieza, para no vender de más. */
function vistaVender() {
  const nec = necesidades(false), m = nec.m;
  // Las piezas de guardián van siempre enteras y juntas; del resto, lo barato se queda en fichas pequeñas
  const ids = Object.keys(MATS).filter(vendible).sort(juntos), bueno = (id) => MATS[id].g === 'gua' || MATS[id].e >= 20;
  const libres = ids.filter((id) => !m.has(id)), buenos = libres.filter(bueno), resto = libres.filter((id) => !bueno(id));
  const sobra = (id) => (st.tengo[id] ?? 0) - m.get(id).n;
  const guarda = ids.filter((id) => m.has(id));
  const lista = (l, fila) => Object.entries(GRUPOS).map(([g, t]) => {
    const x = l.filter((id) => MATS[id].g === g);
    return x.length ? `<h3>${t}</h3><ul class="arm-lista">${x.map(fila).join('')}</ul>` : '';
  }).join('');
  const para = (id) => [...m.get(id).de.keys()].join(', ');
  return `<div class="arm-res">${resumen(nec)}</div>
    <h2>Véndelo todo</h2><p class="arm-txt">Ya no te lo pide ninguna armadura. El número son las rupias que dan por cada uno.</p>
    ${lista(buenos, (id) => filaVenta(id, st.tengo[id] ? `Tienes ${st.tengo[id]}: ${fmt(st.tengo[id] * MATS[id].e)} rupias` : 'Sin uso para mejorar', true))}
    ${resto.length ? `<h3>Calderilla</h3><div class="arm-vende">${resto.map((id) => `<span>${esc(MATS[id].n)} <b>${MATS[id].e}</b></span>`).join('')}</div>` : ''}
    <h2>Vende solo lo que pase de aquí</h2><p class="arm-txt">Todavía hacen falta. Cuando acabes esas armaduras pasarán solos a la lista de arriba.</p>
    ${lista(guarda, (id) => filaVenta(id, sobra(id) > 0 ? `<em>Vende ${fmt(sobra(id))}: ${fmt(sobra(id) * MATS[id].e)} rupias.</em> Guarda ${m.get(id).n}` : `Guarda ${m.get(id).n}: ${esc(para(id))}`, sobra(id) > 0))}
    <p class="arm-txt">Las piezas de guardián también sirven para flechas y armas ancestrales: si las usas, quédate unas pocas aunque ya no te las pida ninguna armadura.</p>`;
}

function pintar() {
  sec.innerHTML = `<div class="arm-cab"></div>
    <div class="arm-seg" role="tablist"><button role="tab" data-vista="arm" aria-selected="${st.vista === 'arm'}">Armaduras</button><button role="tab" data-vista="mat" aria-selected="${st.vista === 'mat'}">Materiales</button><button role="tab" data-vista="ven" aria-selected="${st.vista === 'ven'}">Vender</button></div>
    ${{ arm: vistaArmaduras, mat: vistaMateriales, ven: vistaVender }[st.vista]()}`;
  cabecera();
}

function ponerTengo(li, n) {
  const id = li.dataset.mat, v = Math.max(0, Math.min(999, Math.floor(n) || 0));
  if (v) st.tengo[id] = v; else delete st.tengo[id];
  guardar();
  const e = necesidades().m.get(id);
  li.classList.toggle('ok', v >= e.n);
  $('small', li).innerHTML = subMat(id, e);
  return v;
}

/* ---------- Toques ---------- */

sec.addEventListener('click', (ev) => {
  const t = ev.target;
  const mapa = t.closest('[data-mapa]');
  if (mapa) { alMapa(mapa.dataset.mapa); return; }
  const e = t.closest('.arm-e');
  if (e) { const n = +e.dataset.n, v = st.niveles[e.dataset.pieza]; poner(e.dataset.pieza, v === n ? n - 1 : n); return; }
  const mas = t.closest('[data-mas]');
  if (mas) { const li = mas.closest('li'), i = $('input', li); i.value = ponerTengo(li, (+i.value || 0) + +mas.dataset.mas); return; }
  const v = t.closest('[data-vista]');
  if (v) { st.vista = v.dataset.vista; guardar(); pintar(); cuerpo.scrollTop = 0; return; }
  const a = t.closest('[data-abre]');
  if (a) { const id = a.dataset.abre; abiertas.has(id) ? abiertas.delete(id) : abiertas.add(id); tarjeta(id); }
});
sec.addEventListener('keydown', (ev) => {
  if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('[data-abre]')) { ev.preventDefault(); ev.target.click(); }
  if (ev.key === 'Enter' && ev.target.matches('.arm-c input')) ev.target.blur();
});
sec.addEventListener('change', (ev) => {
  const t = ev.target;
  if (t.dataset.tengo) poner(t.dataset.tengo, t.checked ? 0 : -1);
  else if (t.dataset.op) { st[t.dataset.op] = t.checked; guardar(); const y = cuerpo.scrollTop; pintar(); cuerpo.scrollTop = y; }
  else if (t.matches('.arm-c input')) t.value = ponerTengo(t.closest('li'), +t.value);
});
sec.addEventListener('input', (ev) => { if (ev.target.matches('.arm-c input')) ponerTengo(ev.target.closest('li'), +ev.target.value); });
sec.addEventListener('focusin', (ev) => { if (ev.target.matches('.arm-c input')) ev.target.select(); });
