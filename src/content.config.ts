// Coleção do blog: posts importados do WordPress por tools/import-wp-posts.mjs.
// Novos posts: criar src/content/blog/<slug>.md com o mesmo frontmatter (o corpo pode ser Markdown comum).
import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: z.object({
    titulo: z.string(),
    data: z.coerce.date(),
    atualizado: z.coerce.date().optional(),
    autor: z.string().default('Level Eventos'),
    categorias: z.array(z.string()).default([]),
    tags: z.array(z.string()).default([]),
    imagem: z.string(),
    imagemLargura: z.number().optional(),
    imagemAltura: z.number().optional(),
    imagemCard: z.string(),
    imagemMini: z.string(),
    imagemTopo: z.string(),
    imagemAlt: z.string().default(''),
    resumo: z.string().default(''),
    seoTitulo: z.string().optional(),
    seoDescricao: z.string().optional(),
  }),
});

export const collections = { blog };
