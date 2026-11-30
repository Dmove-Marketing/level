/**
 * capture-wp.mjs — captura uma página do WordPress atual como referência da réplica.
 *
 * Uso: node tools/capture-wp.mjs <caminho> [<caminho> ...]
 *   ex.: node tools/capture-wp.mjs / /aniversarios/ /fale-conosco/
 *
 * Saída em _work/wp/<slug>/ (fora do git):
 *   desktop.png / mobile.png  página inteira (1440 e 390 px de largura)
 *   page.html                 DOM renderizado
 *   svgs.json                 SVGs inline (contexto + markup), para reaproveitar ícones
 *   midias.json               imagens, fundos CSS, vídeos e iframes usados (URLs absolutas)
 *   textos.json               títulos, parágrafos, botões e links na ordem da página
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

// WP_BASE/OUT permitem capturar a réplica local para comparar:
//   WP_BASE=http://localhost:4321 OUT=_work/local node tools/capture-wp.mjs /
const BASE = process.env.WP_BASE || 'https://leveleventos.com.br';
const OUT = process.env.OUT || '_work/wp';
const paths = process.argv.slice(2);
if (!paths.length) {
  console.error('Uso: node tools/capture-wp.mjs <caminho> [<caminho> ...]');
  process.exit(1);
}

const viewports = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } };
const browser = await chromium.launch();

for (const p of paths) {
  const slug = p.replace(/^\/|\/$/g, '').replace(/\//g, '__') || 'home';
  const out = path.join(OUT, slug);
  fs.mkdirSync(out, { recursive: true });

  for (const [vp, size] of Object.entries(viewports)) {
    const page = await browser.newPage({ viewport: size, deviceScaleFactor: 1 });
    // 'networkidle' nunca chega (mapa, Instagram, chat): espera o load + uma pausa
    await page.goto(BASE + p, { waitUntil: 'load', timeout: 90000 });
    await page.waitForTimeout(2500);
    // Rola até o fim para disparar lazy-load e animações de entrada
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 400) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(1200);
    // Força elementos com animação de entrada a aparecerem
    await page.addStyleTag({ content: '.elementor-invisible{visibility:visible!important;opacity:1!important;animation:none!important}' });
    await page.screenshot({ path: path.join(out, `${vp}.png`), fullPage: true });

    if (vp === 'desktop') {
      fs.writeFileSync(path.join(out, 'page.html'), await page.content());
      const data = await page.evaluate(() => {
        const abs = (u) => { try { return new URL(u, location.href).href; } catch { return u; } };
        const visivel = (e) => e.offsetParent !== null || getComputedStyle(e).position === 'fixed';
        const contexto = (e) => {
          const sec = e.closest('section, header, footer, [data-id]');
          return sec ? `${sec.tagName.toLowerCase()}${sec.id ? '#' + sec.id : ''}${sec.dataset.id ? '[' + sec.dataset.id + ']' : ''}` : '';
        };
        const svgs = [...document.querySelectorAll('svg')].filter(visivel).map((s, i) => ({
          i, contexto: contexto(s), texto: (s.closest('a, .elementor-column, li, div')?.innerText || '').trim().slice(0, 60),
          largura: Math.round(s.getBoundingClientRect().width), markup: s.outerHTML,
        }));
        const fundos = [...document.querySelectorAll('*')].filter(visivel).flatMap((e) => {
          const bg = getComputedStyle(e).backgroundImage;
          return bg && bg.includes('url(') ? [...bg.matchAll(/url\(["']?([^"')]+)["']?\)/g)].map((m) => ({ url: abs(m[1]), contexto: contexto(e) })) : [];
        });
        const midias = {
          imagens: [...document.querySelectorAll('img')].filter(visivel).map((i) => ({ url: abs(i.currentSrc || i.src), alt: i.alt, largura: Math.round(i.getBoundingClientRect().width), contexto: contexto(i) })),
          fundos,
          videos: [...document.querySelectorAll('video, video source')].map((v) => abs(v.currentSrc || v.src)).filter(Boolean),
          iframes: [...document.querySelectorAll('iframe')].map((f) => abs(f.src)),
        };
        const textos = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6,p,li,a,button,blockquote,label,input,textarea,select')]
          .filter(visivel)
          .map((e) => ({
            tag: e.tagName.toLowerCase(),
            texto: (e.innerText || e.placeholder || e.value || '').trim().replace(/\s+/g, ' '),
            href: e.getAttribute('href') || undefined,
            contexto: contexto(e),
          }))
          .filter((t) => t.texto || t.href);
        return { svgs, midias, textos, titulo: document.title, descricao: document.querySelector('meta[name=description]')?.content };
      });
      fs.writeFileSync(path.join(out, 'svgs.json'), JSON.stringify(data.svgs, null, 1));
      fs.writeFileSync(path.join(out, 'midias.json'), JSON.stringify(data.midias, null, 1));
      fs.writeFileSync(path.join(out, 'textos.json'), JSON.stringify({ titulo: data.titulo, descricao: data.descricao, textos: data.textos }, null, 1));
      console.log(`${p} → ${out} | ${data.svgs.length} svgs, ${data.midias.imagens.length} imgs, ${data.midias.fundos.length} fundos, ${data.textos.length} textos`);
    }
    await page.close();
  }
}
await browser.close();
