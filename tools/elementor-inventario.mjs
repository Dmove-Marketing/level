/**
 * elementor-inventario.mjs — inventário de uma página Elementor capturada (tools/capture-wp.mjs):
 * por seção de topo, os widgets, textos, imagens (img, galerias, carrosséis) e fundos definidos no CSS do Elementor.
 *
 * Uso: node tools/elementor-inventario.mjs <slug-em-_work/wp>   → grava _work/wp/<slug>/inventario.json e imprime um resumo
 */
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'node-html-parser';

const slug = process.argv[2];
const dir = path.join('_work/wp', slug);
const html = fs.readFileSync(path.join(dir, 'page.html'), 'utf8');
const root = parse(html);
const UP = 'https://leveleventos.com.br/wp-content/uploads/';
const rel = (u) => (u || '').replace(UP, '').replace(/[?#].*$/, '');

// CSS do Elementor desta página (post-<id>.css) e do kit: fundos por elemento
const cssLinks = [...html.matchAll(/href=['"]([^'"]*elementor\/css\/post-\d+\.css[^'"]*)['"]/g)].map((m) => m[1]);
const fundos = {};
for (const href of cssLinks) {
  const css = await (await fetch(href)).text();
  for (const m of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    const urls = [...m[2].matchAll(/url\(["']?([^"')]+)["']?\)/g)].map((u) => rel(u[1]));
    if (!urls.length) continue;
    for (const id of [...m[1].matchAll(/elementor-element-([a-z0-9]+)/g)].map((x) => x[1])) {
      const mobile = /max-width/.test(css.slice(Math.max(0, m.index - 300), m.index)) ? ' (mobile?)' : '';
      fundos[id] = [...new Set([...(fundos[id] || []), ...urls.map((u) => u + mobile)])];
    }
  }
}

const pagina = root.querySelector('[data-elementor-type="wp-page"]');
const secoes = pagina.childNodes.filter((n) => n.tagName).map((s) => {
  const ids = [s.getAttribute('data-id'), ...s.querySelectorAll('[data-id]').map((e) => e.getAttribute('data-id'))];
  return {
    id: s.getAttribute('data-id'),
    widgets: [...new Set(s.querySelectorAll('[data-widget_type]').map((w) => w.getAttribute('data-widget_type')))],
    textos: s.querySelectorAll('h1,h2,h3,h4,h5,h6,p,a.elementor-button,.elementor-icon-box-title,.elementor-icon-box-description,label,button')
      .map((e) => `${e.tagName.toLowerCase()}: ${e.textContent.replace(/\s+/g, ' ').trim()}`)
      .filter((t, i, a) => t.length > 4 && a.indexOf(t) === i),
    imagens: [...new Set(s.querySelectorAll('img').map((i) => rel(i.getAttribute('data-src') || i.getAttribute('src'))))],
    galeria: [...new Set(s.querySelectorAll('.elementor-gallery-item, a[data-elementor-open-lightbox]').map((a) => rel(a.getAttribute('href'))).filter((h) => /\.(avif|jpe?g|png|webp)$/i.test(h)))],
    fundos: Object.fromEntries(ids.filter((i) => fundos[i]).map((i) => [i, fundos[i]])),
    configuracoes: [...new Set(s.querySelectorAll('[data-settings]').map((e) => e.getAttribute('data-settings')).filter((x) => /slides|autoplay|background_video|gallery_layout|columns/.test(x)).map((x) => x.replace(/&quot;/g, '"').slice(0, 300)))],
  };
});

fs.writeFileSync(path.join(dir, 'inventario.json'), JSON.stringify(secoes, null, 1));
for (const s of secoes) {
  console.log(`\n[${s.id}] ${s.widgets.join(', ')}`);
  s.textos.forEach((t) => console.log('   ' + t.slice(0, 200)));
  if (s.imagens.length) console.log('   IMG:', s.imagens.join(' | '));
  if (s.galeria.length) console.log('   GALERIA:', s.galeria.join(' | '));
  for (const [id, f] of Object.entries(s.fundos)) console.log(`   FUNDO ${id}:`, f.join(' | '));
  s.configuracoes.forEach((c) => console.log('   CFG:', c));
}
