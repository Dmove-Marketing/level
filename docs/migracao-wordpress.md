# Migração WordPress → Astro (Cloudflare)

Plano e checklist da migração de leveleventos.com.br do WordPress (Elementor, hospedagem GoDaddy) para este projeto Astro, publicado como Worker de assets estáticos na conta Cloudflare da Dmove.

## Decisões (30/11/2026)

- **Fidelidade:** réplica fiel do WordPress atual (visual e textos). Repaginar depois, página a página.
- **/corporativo/:** a v1 (réplica) fica no endereço oficial; a v2 segue em `/corporativo-v2/` até ser aprovada.
- **DNS:** a zona vai para a Cloudflare da Dmove. Os registros (incluindo MX/e-mail) são copiados antes; a troca de nameservers na GoDaddy só acontece na virada, depois de aprovar o site no `*.workers.dev`.
- **Formulários:** webhook n8n já existente (URL a informar) em `config.json > forms.lead-form.webhooks`.
- **Mídias:** no próprio projeto, servidas pela Cloudflare junto com o site (ver "Mídias no projeto").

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
- [x] `public/_redirects` com os 301 do inventário.

### 2. Mídias
- [x] Mídias usadas pelas páginas e posts espelhadas no CDN no mesmo caminho do WordPress: `clients/level/wp-content/uploads/AAAA/MM/…` (já vêm em AVIF/JPG/PNG otimizados do WordPress).
- [x] Originais da biblioteca copiados no servidor da Dmove (880 arquivos, 08/12/2026). Servem só de reserva para links antigos de arquivos que o site novo não usa.
- [x] Otimização (10/12/2026): imagens trazidas para o projeto, com versões responsivas geradas no build; vídeos com menos de 10 MB.

### 3. Páginas (réplica)
- [x] Home · [x] Aniversários · [x] Debutantes · [x] BIO · [x] Fale Conosco · [x] Blog · [x] 404
- [x] v1 em `/corporativo/` (sem `noindex`); v2 em `/corporativo-v2/` (com `noindex`, fora do sitemap).
- [x] Cada página comparada lado a lado com o WordPress em desktop (1440) e mobile (390).

### 4. Blog
- [x] 9 posts em `src/content/blog/*.md` (importados do WordPress na migração): corpo em HTML limpo, data, categorias, tags, imagens e SEO do Yoast.
- [x] Template do post (`src/pages/[slug].astro`, mesma URL na raiz) e listagem em `/blog/`. Home (Notícias) e rodapé (Últimas) leem da coleção.

### 5. Formulários e rastreamento
- [x] Webhook n8n no `config.json` (`webhook/level-eventos`). [ ] Testar envio real de cada formulário.
- [x] GTM `GTM-W6V76RNH` no `config.json` (desligado no `astro dev`). [x] Container modelo Astro v2 com os IDs da Level importado e publicado (versão 4); os 9 formulários e o popup do WhatsApp testados no site no ar. [x] `npm run test:gtm`.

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

## Integração LPs → n8n → CRM → planilha (conferido em 09/12/2026)

Fluxo `Level Eventos (1)`, webhook `level-eventos`: lê o corpo, procura o e-mail na aba `Leads` da "Planilha de Leads - Level Eventos" (repetido vai só para a aba `2024` da planilha de duplicados), manda a mensagem de WhatsApp (Evolution API) conforme a fila (Casamento, Corporativo, Debutante, Social), cria a oportunidade no **ME Eventos** (`/level/api/v1/budgets`) e acrescenta a linha na aba `Leads`. A fila e o `tipoevento` do CRM saem do texto exato do campo "Tipo de evento".

- **Corrigido neste repositório:** `tipoEventoOptions` agora envia o texto com acento ("Aniversário", "Confraternização corporativa"…), igual ao formulário antigo. Antes, sem acento, o Switch não achava fila (lead descartado) e o CRM recebia `tipoevento` vazio.
- **Teste com payload real (09/12/2026):** payloads do site oficial (aniversários e corporativo) rodaram no editor do n8n com os nós de CRM, planilha e WhatsApp desativados (nada foi enviado). Resultado: fila certa, `tipoevento` 4 (Aniversário) e 6 (Confraternização corporativa), JSON do CRM válido, data virou `2027-12-20`, quebra de linha da mensagem tratada, `numeroconvidados` numérico. Falhas confirmadas: "Organiza UTMS" sai **vazio** (a `Fonte` sem `?` tem prioridade sobre `URL da página`), então `observacao` e `como conheceu` ficam no padrão (9884); `ip` chega `null` (o site manda `IP do usuário`, o fluxo lê `IP remoto`/`Remote IP`).
- **`/corporativo-v2/` ajustada para o padrão do n8n (09/12/2026):** "Tipo de evento" usa a mesma lista `tipoEventoOptions` dos outros formulários (grafia com acento); "Participantes" envia o limite superior da faixa como **número** em `convidados` (50, 100, 200, 300, 400, 401 para "Acima de 400"); `Fonte` agora é `Landing page/corporativo-v2` (distingue da v1). Os campos sem coluna no CRM (flexibilidade de data, formato de montagem, horários, investimento, fase, perfil, faixa de participantes e consentimento LGPD) não viram chave nova: o `forms.ts` os junta ao fim de `Mensagem`, como "Rótulo: valor.", via atributo `data-detalhe`. O payload da v2 tem exatamente as mesmas chaves dos demais formulários.
- **UTMs (conferido de novo em 09/12/2026):** o nó "Organiza UTMS" usa `Fonte || URL da página` e só procura a query string no primeiro que existir. O WordPress mandava `Fonte` com a query inteira (`Landing page/aniversarios?utm_source=ig&…`); o site novo manda `Fonte` só com o rótulo, então as UTMs **não são lidas** e plataforma/campanha/"como conheceu" ficam vazios no CRM e na planilha. Correção sugerida no n8n: usar a `URL da página` quando `Fonte` não tiver `?`. Além disso o n8n ignora os `utm_*` separados e `origem`.
- **IP:** o n8n lê `IP remoto`/`Remote IP`; o site manda `IP do usuário`. O nó "Localização IP" continua mesmo com erro, mas IP e localização ficam vazios.
- **Já compatível com o WordPress:** nomes `Nome`, `WhatsApp`, `E-mail`, `Tipo de evento`, `Data do evento` (dd/mm/aaaa), `Convidados`, `Mensagem`, `URL da página`, `Agente de usuário`; telefone com máscara `(31) 99999-0000` (igual ao WordPress); `Mensagem` ausente vira vazio.
- **Fonte:** `Landing page/<slug>` não é "Site" nem "LandingPage"; o CRM cai em "LandingPage" (9884). A home também.
- O token do ME Eventos está escrito dentro do nó "Organiza - MeEventos" do fluxo: o ideal é mover para uma credencial.

## Roteiro da virada (em duas fases, para não derrubar nada)

**Fase A: só o DNS muda (o site continua no WordPress).**
1. Zona na Cloudflare com os mesmos registros da GoDaddy, todos em **DNS only** (`A @ 160.153.0.61`, `www`, MX, SPF, DMARC, CNAMEs do Microsoft 365 e os 2 SRV). Conferir consultando os nameservers da Cloudflare antes de trocar.
2. GoDaddy: Domínio → DNS → Servidores de nomes → Alterar. Anotar os atuais (`ns29`/`ns30.domaincontrol.com`) para voltar atrás se preciso.
3. Esperar a zona ficar ativa e testar e-mail (enviar e receber).

**Fase B: o site muda.** Só começa quando o time de performance puder alterar o GTM (decisão de 08/12/2026); a fase A não depende disso.
1. Backup do WordPress baixado (All-in-One WP Migration): depois desta fase o `wp-admin` não responde mais pelo domínio.
2. Anexar `leveleventos.com.br` e `www` ao Worker `level-eventos` (substitui o registro A).
3. Regra de redirecionamento na Cloudflare: `www` → domínio sem `www` (301).
4. GTM `GTM-W6V76RNH`: exportar o container atual (backup), importar `docs/gtm/GTM-level-importar.json` (Substituir), conferir no Preview e publicar. A tag de Contact do Google Ads vai pausada (a ação de conversão ainda não existe).
5. Testar HTTPS, redirecionamentos, um envio de formulário (avisar o comercial) e os eventos no GTM.

Voltar atrás: na Fase B, recriar `A @ 160.153.0.61` (DNS only) e publicar a versão anterior do GTM.

## Ferramentas

- `node tools/elementor-inventario.mjs <slug>` lista seções, textos, imagens, galerias e fundos de uma página Elementor já capturada.

- `node tools/capture-wp.mjs /caminho/` captura a página do WordPress (prints desktop e mobile, DOM, textos, mídias e SVGs) em `_work/wp/`. Com `WP_BASE=http://localhost:4321 OUT=_work/local` captura a réplica local para comparar. No Git Bash, prefixe `MSYS_NO_PATHCONV=1` (senão `/` vira caminho do Windows).
- Imagem nova numa página: salve em `src/assets/images/<pasta>/` e use `url(...)` ou `foto(...)` de `src/data/imagens.ts`. Imagem de post do blog: `public/images/blog/`.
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
- Lista de "Tipo de evento": segue a padrão Dmove. Os formulários antigos tinham opções que não existem nela ("Shows e Festivais" em Corporativo e BIO; "Formatura" e "Happy Hour" na BIO).
- Ícones "Painel de LED" e "Mobiliário" redesenhados (versão contornada, parecida com a do Elementor).
- O bloco "Recent Posts / Read more" de dois posts virou "Posts recentes / Saiba mais".

## Mídias no projeto (10/12/2026)

O site não depende mais do `media.dmove.com.br`.

- Páginas: `src/assets/images/{espaco,debutantes,aniversarios,corporativo,corporativo-v2,marca,fundos}`; o build gera AVIF nos tamanhos de cada uso (`src/data/imagens.ts`). O build completo, sem cache, leva cerca de 2 minutos.
- Blog: `public/images/blog/` (o corpo dos posts tem HTML puro, que o Astro não processa).
- Vídeos: `public/videos/`, todos abaixo de 10 MB (o limite do Worker é 25 MB por arquivo). O da v2 saiu do original de 239 MB (960x540). Os arquivos estáticos do Worker ignoram o cabeçalho `Range` (o Safari precisa dele); por isso `worker/videos.js` atende `/videos/*`.
- 301 das mídias antigas: `tools/midias-antigas.json` + `tools/redirects-midia.mjs`, que roda no fim do `npm run build` e escreve cerca de 500 regras em `dist/_redirects`.
- Resta em `public/_redirects` uma regra de reserva, de `/wp-content/uploads/*` para o servidor da Dmove, só para links antigos de arquivos que o site novo não usa. Pode ser apagada.
