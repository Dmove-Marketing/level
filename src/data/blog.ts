// Acesso aos posts do blog (coleção src/content/blog), no formato usado pelos cards, rodapé e barra lateral.
import { getCollection, type CollectionEntry } from 'astro:content';

export type Post = CollectionEntry<'blog'>;

export interface PostResumo {
  titulo: string;
  href: string;
  data: string; // AAAA-MM-DD
  imagem: string; // card 600x450
  miniatura: string; // 150x150
  categorias: string[];
  autor: string;
}

export const hrefPost = (p: Post) => `/${p.id}/`;

const resumo = (p: Post): PostResumo => ({
  titulo: p.data.titulo,
  href: hrefPost(p),
  data: p.data.data.toISOString().slice(0, 10),
  imagem: p.data.imagemCard,
  miniatura: p.data.imagemMini,
  categorias: p.data.categorias,
  autor: p.data.autor,
});

/** Do mais novo para o mais antigo */
export async function postsRecentes(qtd?: number) {
  const posts = (await getCollection('blog')).sort((a, b) => b.data.data.getTime() - a.data.data.getTime());
  return (qtd ? posts.slice(0, qtd) : posts).map(resumo);
}

/** Do mais antigo para o mais novo (o bloco "Notícias" da Home do WordPress mostra os 3 primeiros) */
export async function postsAntigos(qtd: number) {
  const posts = (await getCollection('blog')).sort((a, b) => a.data.data.getTime() - b.data.data.getTime());
  return posts.slice(0, qtd).map(resumo);
}
