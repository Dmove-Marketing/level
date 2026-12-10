// Imagens do site, guardadas no próprio projeto (src/assets/images) e otimizadas no build.
// A chave é o caminho dentro dessa pasta, ex.: 'espaco/level-eventos-84.avif'.
// Os atributos voltam para um <img> comum, para o CSS com escopo de cada página continuar valendo.
import { getImage } from 'astro:assets';
import type { ImageMetadata } from 'astro';

const arquivos = import.meta.glob<ImageMetadata>('/src/assets/images/**/*.{avif,webp,jpg,jpeg,png}', {
  eager: true,
  import: 'default',
});

function meta(nome: string): ImageMetadata {
  const m = arquivos[`/src/assets/images/${nome}`];
  if (!m) throw new Error(`[imagens] não existe: src/assets/images/${nome}`);
  return m;
}

const QUALIDADE = 60;

/** URL de uma versão otimizada (para background CSS, poster de vídeo, lightbox). Nunca amplia o original. */
export async function url(nome: string, largura = 1920, formato: 'avif' | 'webp' | 'jpg' | 'png' = 'avif') {
  const m = meta(nome);
  const r = await getImage({ src: m, width: Math.min(largura, m.width), format: formato, quality: formato === 'avif' ? QUALIDADE : 80 });
  return r.src;
}

/** src + srcset + sizes para um <img>: {...(await foto('pasta/nome.avif', [400, 800], '33vw'))} */
export async function foto(nome: string, larguras: number[], sizes = '100vw') {
  const m = meta(nome);
  const ws = [...new Set(larguras.map((w) => Math.min(w, m.width)))].sort((a, b) => a - b);
  const r = await getImage({ src: m, width: ws[ws.length - 1], widths: ws, format: 'avif', quality: QUALIDADE });
  return { src: r.src, srcset: r.srcSet.attribute, sizes };
}
