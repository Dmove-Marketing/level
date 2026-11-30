# Migração WordPress → Astro (Cloudflare)

Plano e checklist da migração de leveleventos.com.br do WordPress (Elementor, hospedagem GoDaddy) para este projeto Astro, publicado como Worker de assets estáticos na conta Cloudflare da Dmove.

## Decisões (30/11/2026)

- **Fidelidade:** réplica fiel do WordPress atual (visual e textos). Repaginar depois, página a página.
- **/corporativo/:** a v1 (réplica) fica no endereço oficial; a v2 segue em `/corporativo-v2/` até ser aprovada.
- **DNS:** a zona vai para a Cloudflare da Dmove. Os registros (incluindo MX/e-mail) são copiados antes; a troca de nameservers na GoDaddy só acontece na virada, depois de aprovar o site no `*.workers.dev`.
- **Formulários:** webhook n8n já existente (URL a informar) em `config.json > forms.lead-form.webhooks`.
- **Mídias:** CDN `media.dmove.com.br/clients/level/` (`config.json > media.cdn_base`).

## Inventário do WordPress

| Tipo | URL | Origem | Destino |
|---|---|---|---|
| Página | `/` | Home (Elementor) | réplica |
| Página | `/aniversarios/` | Elementor Canvas | réplica |
| Página | `/debutantes/` | Elementor Canvas | réplica |
| Página | `/bio/` | Elementor Canvas | réplica |
| Página | `/corporativo/` | Elementor Canvas | **feita** (v1) |
| Página | `/fale-conosco/` | tema + Contact Form 7 | réplica |
| Página | `/blog/` | listagem de posts | réplica (gerada da coleção) |
| Posts (9) | `/<slug>/` (na raiz) | editor clássico | Content Collection em Markdown, **mesma URL** |
| Categorias | `/category/blog/`, `/category/noticias/` | | 301 → `/blog/` |
| Tags (8) | `/tag/*` | | 301 → `/blog/` |
| Autores | `/author/*` | | 301 → `/blog/` |
| Lixo do tema Technum (≈ 80 URLs demo em inglês) | `/case-studies/*`, `/portfolio/*`, `/projects/*`, `/team/*`, `/careers/*`, `/services/*` e taxonomias `technum_*` | conteúdo de demonstração indexado | **não migrar**: 301 → `/` |
| Arquivos | `/wp-content/uploads/*` | biblioteca de mídia (508 itens) | espelho no CDN + 301 |

Rastreamento atual: GTM `GTM-W6V76RNH` em todas as páginas. SEO: Yoast (títulos, descrições e OG por página/post: extrair via `yoast_head_json` da REST API).

## Etapas

### 1. Fundação
- [x] `astro.config.mjs`: `trailingSlash: 'always'` (URLs do WP terminam em `/`).
- [x] Layout compartilhado da réplica: cabeçalho/menu, rodapé, botão de WhatsApp, fontes do tema.
- [x] `wrangler.jsonc` (Worker `level-eventos`, `assets.directory: ./dist`) e `public/_headers` (cache), no padrão do projeto `bandeiras`.
- [x] `public/_redirects` com os 301 do inventário (falta o de `/wp-content/uploads/`, depois do espelho completo).

### 2. Mídias
- [x] Mídias usadas pelas páginas e posts espelhadas no CDN no mesmo caminho do WordPress: `clients/level/wp-content/uploads/AAAA/MM/…` (já vêm em AVIF/JPG/PNG otimizados do WordPress).
- [ ] Espelhar o restante da biblioteca e redirecionar `/wp-content/uploads/*` com 301 (preserva links externos e Google Imagens).
- [ ] Otimização: as galerias das landing pages usam as fotos grandes (`-scaled`, até 2560 px), como no Elementor; gerar versões menores para a grade.

### 3. Páginas (réplica)
- [x] Home · [x] Aniversários · [x] Debutantes · [x] BIO · [x] Fale Conosco · [x] Blog · [x] 404
- [x] v1 em `/corporativo/` (sem `noindex`); v2 em `/corporativo-v2/` (com `noindex`, fora do sitemap).
- [x] Cada página comparada lado a lado com o WordPress em desktop (1440) e mobile (390).

### 4. Blog
- [x] 9 posts em `src/content/blog/*.md` (`node tools/import-wp-posts.mjs`): corpo em HTML limpo, data, categorias, tags, imagens e SEO do Yoast.
- [x] Template do post (`src/pages/[slug].astro`, mesma URL na raiz) e listagem em `/blog/`. Home (Notícias) e rodapé (Últimas) leem da coleção.

### 5. Formulários e rastreamento
- [x] Webhook n8n no `config.json` (`webhook/level-eventos`). [ ] Testar envio real de cada formulário.
- [x] GTM `GTM-W6V76RNH` no `config.json` (desligado no `astro dev`). [ ] Importar o container modelo Astro (`docs/gtm/LEIA-ME.md`) antes da virada: o atual é do WordPress e não lê os eventos de formulário do site novo. [ ] `npm run test:gtm`.

### 6. SEO
- [x] Títulos e descrições do Yoast nas páginas e posts; canonical e og:url em todas as páginas.
- [x] `sitemap-index.xml` (16 URLs, as mesmas do sitemap do Yoast) e `robots.txt`.
- [x] As 106 URLs do sitemap antigo testadas no Worker local (`wrangler dev`): 16 dão 200 e 90 dão 301 para página que existe; nenhuma falha. Nenhuma mídia quebrada nas páginas.

### 7. Cloudflare
- [ ] `wrangler login` (precisa de você, no terminal) e primeiro deploy em `level-eventos.<conta>.workers.dev`.
- [ ] Revisão e aprovação do site no `workers.dev`.
- [ ] Adicionar a zona `leveleventos.com.br` na Cloudflare e conferir **todos** os registros copiados (MX, SPF, DKIM, verificações).
- [ ] **Virada:** trocar os nameservers na GoDaddy → anexar o domínio (e `www`) ao Worker → checar HTTPS, formulários e GTM.
- [ ] Manter o WordPress e um backup (All-in-One WP Migration) até confirmar o site novo no ar.

### 8. Depois da virada
- [ ] Google Search Console: reenviar o sitemap e acompanhar erros de rastreamento.
- [ ] Desligar a hospedagem do WordPress só após o período de segurança combinado.

## Ferramentas

- `node tools/import-wp-posts.mjs` reimporta os posts do WordPress (sobrescreve `src/content/blog/`); depois `node tools/mirror-wp-media.mjs --lista _work/posts-midias.txt`.
- `node tools/elementor-inventario.mjs <slug>` lista seções, textos, imagens, galerias e fundos de uma página Elementor já capturada.

- `node tools/capture-wp.mjs /caminho/` captura a página do WordPress (prints desktop e mobile, DOM, textos, mídias e SVGs) em `_work/wp/`. Com `WP_BASE=http://localhost:4321 OUT=_work/local` captura a réplica local para comparar. No Git Bash, prefixe `MSYS_NO_PATHCONV=1` (senão `/` vira caminho do Windows).
- `node tools/mirror-wp-media.mjs AAAA/MM/arquivo.ext ...` espelha arquivos da biblioteca do WordPress no CDN no mesmo caminho; nas páginas, use `wp('AAAA/MM/arquivo.ext')` de `src/data/site.ts`.
- `wrangler deploy --dry-run` antes de publicar: nenhum arquivo do `dist/` pode passar de 25 MB.

## Diferenças intencionais em relação ao WordPress

- Sem a lupa de busca do cabeçalho (o site estático não tem busca).
- Rodapé: "© 2025 Leval Eventos. Desenvolvido pela Agência Site Líder" virou "© <ano> Level Eventos. Desenvolvido por Dmove".
- Menu BLOG apontava para `/#blog` (âncora inexistente): agora vai para `/blog/`. O botão "Solicitar orçamento" da seção Sobre apontava para `/`: agora vai para `/#contato`.
- Formulário da Home: mesmos campos e visual, mas com o motor padrão Dmove (tipo de evento em lista, calendário na data, validação de telefone).
- O JSON-LD de FAQ da Home (perguntas de demonstração do tema, em inglês) não foi migrado.
- Fale Conosco mantém a foto de banco de imagens do tema e os ícones no azul padrão (`#005aac`), como no original: candidatos a trocar por foto e cor da Level.
- Post da Sicoob: a imagem `IMG_1545-2.heic` já estava quebrada no WordPress (arquivo inexistente e formato que navegador não abre); saiu.
- Emojis dos posts voltam a ser texto (o WordPress os trocava por imagens do s.w.org).
- Formulários de Aniversários, Debutantes e BIO usam o preset `social` (sem "Nome da empresa"); o do Corporativo segue com `corporativo`.
- Botão de WhatsApp (widget Dmove) aparece em todas as páginas, inclusive onde o WordPress não tinha.
