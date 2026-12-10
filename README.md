# Level-Eventos

Site da Level Eventos (https://leveleventos.com.br) em Astro, criado a partir do `dmove-astro-template`.

- **No ar:** o site inteiro, migrado do WordPress, num Worker da Cloudflare (`level-eventos`, conta da Level). Histórico em `docs/migracao-wordpress.md`.
- **Páginas:** `/corporativo` (v1) e `/corporativo-v2` (nova LP corporativa, em revisão, `noindex`), além de aniversários, debutantes, blog e institucionais.
- **Mídias:** no próprio projeto, sem CDN externo. Páginas em `src/assets/images/` (use `url()` ou `foto()` de `src/data/imagens.ts`); blog em `public/images/blog/`; vídeos em `public/videos/` (limite de 25 MB por arquivo; mantenha abaixo de 10 MB). Originais da v2 no Drive (pasta da Natalia).
- **Anotações internas** (briefing, copy, formulário da cliente, decisões): no Cérebro da Dmove, em `Clientes/Level eventos/Criação/LP Corporativo/`.

---

# dmove-astro-template

Template de landing page da Dmove (Astro 7, estático) — modelo para clonar a cada novo projeto de cliente.

---

## Inicio rapido

```bash
npm install
npm run dev      # http://localhost:4321
npm run build
```

Preencha o `config.json` (dominio, GTM, webhook, WhatsApp, preset do formulario) antes de comecar.

---

## Como publicar

**Parta sempre da `main` atualizada.** Push na `main` salva no GitHub, mas não publica o site.

```bash
git pull
npm install
npx wrangler login          # só na primeira vez, com acesso à conta Cloudflare da Level
npm run test:gtm
npm run deploy              # build + wrangler deploy
```

O build completo leva cerca de 2 minutos na primeira vez (geração das imagens). Não há publicação pela VPS nem por Release.

---

## O que esse template tem alem do Astro padrao

### config.json — configuracao central

Tudo que muda de cliente para cliente vive aqui: nome, GTM ID, WhatsApp, webhook dos leads, preset do formulario (social ou corporativo), dominio de deploy. Nenhum outro arquivo precisa ser editado para configurar um projeto novo.

### Captacao de leads (formulario + WhatsApp)

O template tem dois caminhos de captacao que enviam para o mesmo webhook:

- **Formulario** — campos padronizados por preset. O preset `social` tem: nome, telefone, email, tipo de evento, data, convidados. O `corporativo` adiciona "empresa" como primeiro campo. Validacao com mascara de telefone, honeypot anti-spam, e estado de loading no botao.

- **WhatsApp conversacional** — widget flutuante que simula um chat. Faz as perguntas uma a uma (nome, telefone, email, tipo de evento, data, convidados) e so abre o WhatsApp depois de coletar tudo. O lead vai pro webhook antes de abrir a conversa.

### Tracking completo

O template produz todos os sinais que o container GTM da Dmove consome:

- **UTMs e click IDs** — capturados da URL e gravados em cookies 1st-party (90 dias). Sobrevivem a fechar a aba e voltar depois.
- **Meta CAPI** — `fbc`, `fbp`, `external_id` (UUID 365d), `event_id` (UUID por pageview para dedup Pixel x CAPI).
- **Google Ads** — `gclid`, `gbraid`, `wbraid` enviados no payload para atribuicao offline (OCI).
- **IP do visitante** — capturado via Cloudflare trace (ou ipify como fallback) e enviado no payload.
- **Enhanced Conversions** — o GTM le email/telefone/nome do DOM do formulario que enviou (`form[data-form-id] [name=nome|telefone|email]`) ou do espelho `[data-wa-form]` do popup. Nada de PII no dataLayer.
- **Eventos GTM** — `form_start`, `form_submit` (conversao Lead), `form_error` (form e WhatsApp) e `whatsapp_click` (conversao Contact).
- **Container GTM pronto** — `docs/gtm/GTM-modelo-dmove-astro-v2.json`, com LEIA-ME de importacao e `npm run test:gtm` (testa o container contra o site sem GTM e sem lead real).

### Componentes de UI

- **Img** — wrapper do Image do Astro. Converte para WebP/AVIF no build. Use `priority` na imagem do hero (LCP).
- **Video** — player de video self-hosted (.mp4). Lazy-load. Gera JSON-LD VideoObject para o Google automaticamente.
- **StaticMap** — Google Maps com overlay que bloqueia cliques (evita ponto de fuga da LP).

### Layout Base

Toda pagina usa o `Base.astro` que monta o `<head>` completo: SEO, Open Graph, canonical, JSON-LD, GTM, UTM capture, WhatsApp widget, fontes. Aceita props: `title`, `description`, `ogImage`, `theme` (dark/light), `hideWhatsApp`, `jsonLd`.

### Home de triagem

Quando o cliente tem mais de um funil (ex: casamentos + corporativo + debutantes), a raiz `/` vira uma home leve que pergunta o tipo de evento e direciona para a LP certa. Documentacao em `docs/home-triagem.md`.

## Estrutura do projeto

```
config.json                  <- configuracao do cliente (GTM, WhatsApp, webhook, deploy)
src/
  layouts/Base.astro         <- layout obrigatorio (SEO, GTM, WhatsApp, fontes)
  pages/                     <- paginas do site (.astro)
  components/
    ui/
      WhatsAppWidget.astro   <- widget conversacional (perguntas uma a uma)
      Img.astro              <- imagem otimizada (WebP/AVIF)
      Video.astro            <- video self-hosted + JSON-LD
      StaticMap.astro         <- mapa sem ponto de fuga
    tracking/
      GTMHead.astro          <- snippet GTM no <head>
      GTMBody.astro          <- <noscript> GTM no <body>
      UTMCapture.astro       <- captura UTMs + click IDs + external_id
      InteractionTrigger.astro <- eventos de interacao para GTM
  scripts/
    forms.ts                 <- motor de envio (validacao, IP, tracking, webhook)
    form-presets.ts           <- campos por funil (social / corporativo)
    lead-payload.ts           <- mapa de campos para o n8n + opcoes de tipo_evento
    smooth-scroll.ts          <- scroll suave (Lenis)
  styles/
    global.css               <- design system base (CSS vars)
  assets/images/             <- imagens das paginas, processadas no build
  data/imagens.ts            <- url() e foto(): geram as versoes responsivas
public/
  fonts/                     <- fontes self-hosted (.woff2/.ttf)
  images/                    <- favicon, OG image, avatar WhatsApp, fotos do blog
  videos/                    <- videos do site
worker/
  videos.js                  <- responde Range em /videos/* (Safari)
tools/
  extract-preview.mjs        <- separa base64 do HTML do Claude Design
  shot.mjs                   <- screenshots de QA (Playwright)
  redirects-midia.mjs        <- 301 das midias antigas do WordPress (roda no build)
scripts/
  compare.mjs                <- VRT (visual regression test, 3 viewports)
  run-lighthouse.mjs          <- auditoria de performance
docs/
  design-brief.md            <- brief para o time de criacao (Claude Design)
  home-triagem.md            <- padrao de home com 2+ funis
  performance.md             <- playbook de performance (LCP, fontes, cache)
  tracking-gtm.md            <- contrato entre o site e o container GTM
```

---

## Documentacao

| Documento | Para quem |
|-----------|-----------|
| [CLAUDE.md](./CLAUDE.md) | Para a IA — playbook completo de implementacao (7 fases) |
| [docs/design-brief.md](./docs/design-brief.md) | Para o time de criacao — o que entregar no Claude Design |
| [docs/home-triagem.md](./docs/home-triagem.md) | Para quem monta a home de clientes com 2+ funis |
| [docs/performance.md](./docs/performance.md) | Para otimizar LCP, fontes, imagens, cache |
| [docs/tracking-gtm.md](./docs/tracking-gtm.md) | Para entender o contrato site x GTM |
