// Gera docs/index.html (português) e docs/en/index.html (inglês) a partir de index.html (fonte do artefacto).
// A tradução está em en.js. Se um texto português mudar e a tradução deixar de coincidir, o build falha e diz qual.
const fs = require('fs');
const en = require('./en.js');
const src = fs.readFileSync('index.html', 'utf8');
const SITE = 'https://amcalexandre.github.io/diagnostico-pronto-a-vender/';

function page(source, o) {
  const i = source.indexOf('<div class="wrap">');
  if (i < 0) throw new Error('marcador <div class="wrap"> em falta');
  const head = source.slice(0, i).replace(/<meta name="claude:viewport-fit-sides"[^>]*>\n?/, '');
  return `<!doctype html>
<html lang="${o.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="description" content="${o.desc}">
<meta property="og:title" content="${o.title}">
<meta property="og:description" content="${o.desc}">
<meta property="og:type" content="website">
<meta property="og:image" content="${SITE}icone.png">
<link rel="alternate" hreflang="pt-PT" href="${SITE}">
<link rel="alternate" hreflang="en" href="${SITE}en/">
<link rel="icon" type="image/png" href="${o.up}icone.png">
<link rel="apple-touch-icon" href="${o.up}icone.png">
<style>body{margin:0}img{max-width:100%}</style>
${head}</head>
<body>
${source.slice(i)}</body>
</html>
`;
}
function swap(s, a, b) {
  if (!s.includes(a)) throw new Error('texto em falta na fonte: ' + a.slice(0, 70));
  return s.split(a).join(b);
}
const CITY = '<span>Lisboa</span>';
const link = (href, label, lang) => ` · <a href="${href}" lang="${lang}" hreflang="${lang}" style="color:inherit">${label}</a>`;

// ---------- português ----------
const pt = page(swap(src, CITY, '<span>Lisboa' + link('en/', 'English', 'en') + '</span>'), {
  lang: 'pt-PT', up: '', title: 'A sua casa está pronta para entrar no mercado?',
  desc: 'Diagnóstico gratuito para proprietários: avalie o seu imóvel em 32 critérios e saiba se está pronto para entrar no mercado.',
});
fs.mkdirSync('docs/en', { recursive: true });
fs.writeFileSync('docs/index.html', pt);
console.log('docs/index.html', pt.length, 'bytes');

// ---------- inglês ----------
// A lista de concelhos e freguesias (entre PT:BEGIN e PT:END) fica intocada.
const a = src.indexOf('/*PT:BEGIN*/'), b = src.indexOf('/*PT:END*/');
if (a < 0 || b < 0) throw new Error('marcadores PT:BEGIN / PT:END em falta');
function translate(part) {
  // 1. bloco GROUPS
  const g0 = part.indexOf('var GROUPS = ['), g1 = part.indexOf('var BANDS = [');
  if (g0 >= 0 && g1 > g0) {
    const w = t => (t.match(/",(\d),"/g) || []).join('');
    const old = part.slice(g0, g1);
    if (w(old) !== w(en.groups)) throw new Error('GROUPS: os pesos ou o número de critérios em inglês não coincidem com o português');
    part = part.slice(0, g0) + en.groups + part.slice(g1);
  }
  // 2. linhas de código inteiras
  const lines = part.split('\n');
  for (const [prefix, repl] of en.lines) {
    const hits = lines.map((l, k) => (l.trimStart().startsWith(prefix) ? k : -1)).filter(k => k >= 0);
    if (!hits.length) continue; // pode estar na outra metade
    if (hits.length > 1) throw new Error('linha ambígua: ' + prefix);
    const k = hits[0];
    lines[k] = lines[k].slice(0, lines[k].length - lines[k].trimStart().length) + repl;
    used.add(prefix);
  }
  part = lines.join('\n');
  // 3. textos exatos, os mais longos primeiro
  for (const [p, e] of [...en.pairs].sort((x, y) => y[0].length - x[0].length)) {
    if (part.includes(p)) { part = part.split(p).join(e); used.add(p); }
  }
  return part;
}
const used = new Set();
let enSrc = translate(src.slice(0, a)) + src.slice(a, b) + translate(src.slice(b));
const missing = [...en.lines, ...en.pairs].map(x => x[0]).filter(k => !used.has(k));
if (missing.length) throw new Error('traduções que já não coincidem com a fonte:\n  ' + missing.join('\n  '));
enSrc = swap(enSrc, CITY, '<span>Lisbon' + link('../', 'Português', 'pt-PT') + '</span>');
const eng = page(enSrc, {
  lang: 'en', up: '../', title: 'Is your home ready to go on the market?',
  desc: 'Free check for property owners in Portugal: rate your property on 32 criteria and find out whether it is ready to go on the market.',
});
fs.writeFileSync('docs/en/index.html', eng);
console.log('docs/en/index.html', eng.length, 'bytes');

// Aviso: texto português que possa ter ficado por traduzir (fora da lista de concelhos e dos comentários).
const body = (eng.slice(0, eng.indexOf('/*PT:BEGIN*/')) + eng.slice(eng.indexOf('/*PT:END*/')))
  .replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '');
const ok = /António|Português|pt-PT|certidão permanente|licença de utilização|ficha técnica da habitação|Finanças|Direção-Geral do Território|Instituto Nacional de Estatística|[̀-ͯ]/;
const left = body.split('\n').filter(l => /[ãõçáéíóúâêôàÁÉÍÓÚ]/.test(l.replace(new RegExp(ok.source, 'g'), '')));
if (left.length) console.log('POR TRADUZIR (' + left.length + ' linhas):\n' + left.map(l => '  ' + l.trim().slice(0, 160)).join('\n'));
