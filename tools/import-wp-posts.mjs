/**
 * import-wp-posts.mjs — importa os posts do WordPress para src/content/blog/<slug>.md
 *
 * Uso: node tools/import-wp-posts.mjs
 *
 * - Lê a API pública (/wp-json/wp/v2/posts?_embed) com título, datas, categorias, tags,
 *   imagem destacada e SEO do Yoast.
 * - Limpa o HTML: tira classes/atributos colados do ChatGPT, srcset, ids; desembrulha links para
 *   páginas de anexo (não existem no site estático); troca links internos por caminhos relativos;
 *   troca imagens de /wp-content/uploads/ pelo espelho no CDN.
 * - Grava cada post como Markdown com o corpo em HTML (um bloco por linha, separado por linha em
 *   branco, para o Markdown não mexer no HTML).
 * - Lista as mídias usadas em _work/posts-midias.txt (enviar com tools/mirror-wp-media.mjs --lista).
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { parse } from 'node-html-parser';

const require = createRequire(import.meta.url);
const config = require('../config.json');

const SITE = 'https://leveleventos.com.br';
const UP = `${SITE}/wp-content/uploads/`;
const CDN = `${config.media.cdn_base}/wp-content/uploads/`;
const OUT = 'src/content/blog';

const midias = new Set();
const paraCdn = (url) => {
  if (!url?.startsWith(UP)) return url;
  const rel = url.slice(UP.length).replace(/[?#].*$/, '');
  midias.add(rel);
  return CDN + rel;
};

const res = await fetch(`${SITE}/wp-json/wp/v2/posts?per_page=100&_embed=1`);
if (!res.ok) throw new Error(`API respondeu ${res.status}`);
const posts = await res.json();

const classesMantidas = /^(gallery|gallery-item|gallery-icon|gallery-caption|gallery-columns-\d+|wp-caption|wp-caption-text|align(none|left|right|center)|landscape|portrait)$/;

const ehAnexoOuVazio = (href) => {
  if (!href || href.startsWith('?')) return true;
  if (!href.startsWith(SITE)) return false;
  // Página de anexo do WordPress (/post/nome-da-foto/): não existe no site estático
  return href.slice(SITE.length).split('?')[0].split('/').filter(Boolean).length >= 2;
};

function limpar(html) {
  // 1ª passada: desembrulha links de anexo e <span> sem atributos relevantes, tira o rodapé do tema.
  // Desembrulhar cria nós novos, então os atributos são tratados numa 2ª passada sobre o HTML resultante.
  // Emojis que o WordPress troca por imagem do s.w.org voltam a ser texto
  html = html.replace(/<img[^>]*class="[^"]*\bemoji\b[^"]*"[^>]*alt="([^"]*)"[^>]*>/g, '$1')
    .replace(/<img[^>]*alt="([^"]*)"[^>]*src="https:\/\/s\.w\.org\/images\/core\/emoji[^"]*"[^>]*>/g, '$1')
    .replace(/<img[^>]*src="https:\/\/s\.w\.org\/images\/core\/emoji[^"]*"[^>]*alt="([^"]*)"[^>]*>/g, '$1');
  let root = parse(html, { comment: false });
  root.querySelectorAll('.post-meta-footer').forEach((e) => e.remove());
  // .heic não abre em navegador (e o IMG_1545-2.heic do post da Sicoob nem existe mais no WordPress)
  root.querySelectorAll('img[src$=".heic"], img[src$=".HEIC"]').forEach((e) => e.remove());
  let mudou = true;
  while (mudou) {
    mudou = false;
    for (const el of root.querySelectorAll('a, span')) {
      const desembrulha = el.tagName === 'A' ? ehAnexoOuVazio(el.getAttribute('href') || '') : !el.getAttribute('style');
      if (desembrulha) { el.replaceWith(el.innerHTML); mudou = true; break; }
    }
  }
  root = parse(root.toString(), { comment: false });

  for (const el of root.querySelectorAll('*')) {
    // classes: só as que o CSS do post usa
    const cls = (el.getAttribute('class') || '').split(/\s+/).filter((c) => classesMantidas.test(c));
    if (cls.length) el.setAttribute('class', cls.join(' ')); else el.removeAttribute('class');
    for (const attr of Object.keys(el.attributes)) {
      if (/^(data-|aria-|id$|srcset$|sizes$|style$|decoding$|fetchpriority$|tabindex$|dir$)/.test(attr)) el.removeAttribute(attr);
    }
    if (el.tagName === 'IMG') {
      el.setAttribute('src', paraCdn(el.getAttribute('src')));
      el.setAttribute('loading', 'lazy');
      el.setAttribute('decoding', 'async');
      if (!el.hasAttribute('alt')) el.setAttribute('alt', '');
    }
    if (el.tagName === 'A') {
      const href = (el.getAttribute('href') || '').replace(/[?&]utm_source=chatgpt\.com/, '').replace(/\?$/, '');
      const interno = href.startsWith(SITE);
      const rel = interno ? href.slice(SITE.length) : href;
      if (href.startsWith(UP)) el.setAttribute('href', paraCdn(href));
      else if (interno) {
        el.setAttribute('href', rel || '/');
        el.removeAttribute('target');
        el.removeAttribute('rel');
      }
      else {
        el.setAttribute('href', href);
        el.setAttribute('target', '_blank');
        el.setAttribute('rel', 'noopener');
      }
    }
  }

  // 3ª passada: <div>/<section> sem atributo nenhum (embrulhos colados do ChatGPT) saem; vazios também
  let sobrou = true;
  while (sobrou) {
    sobrou = false;
    for (const el of root.querySelectorAll('div, section')) {
      if (Object.keys(el.attributes).length) continue;
      if (el.innerHTML.trim()) el.replaceWith(el.innerHTML); else el.remove();
      sobrou = true;
      break;
    }
  }
  root = parse(root.toString(), { comment: false });

  // Um bloco de topo por linha, separados por linha em branco
  return root.childNodes
    .map((n) => n.toString().replace(/\s*\n\s*/g, ' ').trim())
    .filter(Boolean)
    .join('\n\n');
}

const texto = (html) => parse(html || '').textContent.replace(/\s+/g, ' ').trim();
const yaml = (s) => JSON.stringify(s ?? '');

fs.mkdirSync(OUT, { recursive: true });
for (const p of posts) {
  const termos = p._embedded?.['wp:term'] || [];
  const categorias = (termos[0] || []).map((t) => texto(t.name));
  const tags = (termos[1] || []).map((t) => texto(t.name));
  const media = p._embedded?.['wp:featuredmedia']?.[0];
  const tam = media?.media_details?.sizes || {};
  const imagem = paraCdn(media?.source_url);
  const card = paraCdn(tam.technum_post_grid_3_columns?.source_url || media?.source_url);
  const mini = paraCdn(tam.thumbnail?.source_url || media?.source_url);
  const topo = paraCdn(tam.technum_post_thumbnail_default?.source_url || media?.source_url);
  const y = p.yoast_head_json || {};

  const fm = [
    '---',
    `titulo: ${yaml(texto(p.title.rendered))}`,
    `data: ${p.date.slice(0, 10)}`,
    `atualizado: ${p.modified.slice(0, 10)}`,
    `autor: ${yaml(p._embedded?.author?.[0]?.name || 'Level Eventos')}`,
    `categorias: ${JSON.stringify(categorias)}`,
    `tags: ${JSON.stringify(tags)}`,
    `imagem: ${yaml(imagem)}`,
    `imagemLargura: ${media?.media_details?.width || 0}`,
    `imagemAltura: ${media?.media_details?.height || 0}`,
    `imagemCard: ${yaml(card)}`,
    `imagemMini: ${yaml(mini)}`,
    `imagemTopo: ${yaml(topo)}`,
    `imagemAlt: ${yaml(media?.alt_text || '')}`,
    `resumo: ${yaml(texto(p.excerpt.rendered).replace(/\s*\[…\]$/, '…'))}`,
    `seoTitulo: ${yaml(y.title || '')}`,
    `seoDescricao: ${yaml(y.description || y.og_description || '')}`,
    '---',
    '',
  ].join('\n');

  fs.writeFileSync(path.join(OUT, `${p.slug}.md`), fm + limpar(p.content.rendered) + '\n');
  console.log(`${p.slug}.md`);
}

fs.writeFileSync('_work/posts-midias.txt', [...midias].sort().join('\n') + '\n');
console.log(`${posts.length} posts, ${midias.size} mídias em _work/posts-midias.txt`);
