# Passo a passo da migração: leveleventos.com.br

WordPress (GoDaddy) → Astro no Cloudflare Workers. Duas fases: na **A** só o DNS muda e o site continua no WordPress; na **B** o domínio passa a apontar para o site novo.

Legenda: **[Você]** faz no painel · **[Claude]** confere por consulta DNS/HTTP, sem acessar painel · **[Performance]** time de performance da Dmove.

Antes de qualquer coisa: o e-mail da Level é Microsoft 365 e fica na zona de DNS. Por isso nada de apagar registro e todos os da Cloudflare ficam em **DNS only** (nuvem cinza).

---

## Fase A: DNS para a Cloudflare (o visitante não percebe nada)

### A1. Fechar a zona na Cloudflare [Você]
Conta da Level → domínio `leveleventos.com.br` → **DNS → Registros**. Tem de ficar assim (tudo **DNS only**):

| Tipo | Nome | Conteúdo | Observação |
|---|---|---|---|
| A | `@` | `160.153.0.61` | hospedagem atual (WordPress) |
| CNAME | `www` | `leveleventos.com.br` | |
| MX | `@` | `leveleventos-com-br.mail.protection.outlook.com` | prioridade 0 |
| TXT | `@` | `NETORG19477573.onmicrosoft.com` | verificação Microsoft |
| TXT | `@` | `v=spf1 include:secureserver.net -all` | **não alterar** |
| TXT | `_dmarc` | `v=DMARC1; p=reject; adkim=r; aspf=r; rua=mailto:dmarc_rua@onsecureserver.net;` | |
| CNAME | `autodiscover` | `autodiscover.outlook.com` | |
| CNAME | `email` | `email.secureserver.net` | |
| CNAME | `lyncdiscover` | `webdir.online.lync.com` | |
| CNAME | `sip` | `sipdir.online.lync.com` | |
| CNAME | `msoid` | `clientconfig.microsoftonline-p.net` | |
| CNAME | `_domainconnect` | `_domainconnect.gd.domaincontrol.com` | opcional (só serve à GoDaddy) |
| SRV | `_sip._tls` | prioridade 100, peso 1, porta 443, destino `sipdir.online.lync.com` | **adicionar à mão** (a importação recusa) |
| SRV | `_sipfederationtls._tcp` | prioridade 100, peso 1, porta 5061, destino `sipfed.online.lync.com` | **adicionar à mão** |

No painel da Cloudflare, os dois SRV: **Adicionar registro → SRV**, preencher o nome só com `_sip._tls` (e `_sipfederationtls._tcp`), serviço/protocolo já vêm no nome.

Depois, na página **Visão geral** do domínio, anotar os **dois nameservers** (`xxxx.ns.cloudflare.com`).

### A2. Conferir a zona antes da troca [Claude] (ou você, no terminal)
```powershell
node tools/conferir-dns.mjs <nameserver-1> <nameserver-2>
```
Tem de terminar em **"Zona idêntica à da GoDaddy"**. Qualquer "DIFERENTE" se corrige na Cloudflare e roda de novo. Ainda não mexa na GoDaddy.

### A3. Combinar a janela [Você]
Avisar o cliente que há uma troca de DNS sem impacto esperado. Evitar sexta à tarde. Tem de ter alguém para testar e-mail na hora.

### A4. Trocar os nameservers na GoDaddy [Você]
1. GoDaddy → **Meus produtos → Domínios → leveleventos.com.br → DNS**.
2. **Servidores de nomes → Alterar → Inserir meus próprios servidores de nomes (avançado)**.
3. Colar os dois da Cloudflare (substituindo `ns29.domaincontrol.com` e `ns30.domaincontrol.com`; **anote os dois antigos**, são o caminho de volta). Salvar.
4. DNSSEC deve estar desligado (está). Se a GoDaddy pedir confirmação por e-mail, o titular do domínio é "Eventos GV".

### A5. Esperar a zona ficar ativa [Você / Claude]
A Cloudflare manda e-mail quando ativa; costuma levar de minutos a poucas horas (no máximo 24 h). Na Cloudflare, **Visão geral → Verificar servidores de nomes agora** acelera.
[Claude] confere:
```powershell
node tools/conferir-dns.mjs --atual
```
e que o site oficial continua abrindo (ainda é o WordPress).

### A6. Testar e-mail [Você]
Enviar um e-mail **de** uma conta @leveleventos.com.br para um Gmail e responder de volta. Abrir o Outlook/Teams e ver se conecta. Se algo falhar: **voltar os nameservers antigos na GoDaddy** (A4, passo 3) e avisar.

**Fim da Fase A.** Nada mudou para o visitante. Pode ficar assim o tempo que precisar.

---

## Fase B: o site novo entra no ar

### Pré-requisitos (todos)
- [ ] Fase A concluída e e-mail testado.
- [ ] **[Performance]** com data para importar e publicar o GTM no mesmo dia (`docs/gtm/GTM-level-importar.json`, modo **Substituir**; exportar o atual antes como backup). A tag de Contact do Google Ads vai pausada.
- [ ] **Backup do WordPress** baixado (All-in-One WP Migration). Depois da Fase B o `wp-admin` não abre mais pelo domínio.
- [ ] Cliente aprovou o site no `level-eventos.adm-adc.workers.dev`.
- [ ] **Lead de teste** feito no site de teste e conferido nos 3 destinos (WhatsApp, ME Eventos, aba `Leads`). Detalhes em `docs/migracao-wordpress.md`.
- [ ] Nenhuma mídia nova no WordPress desde 08/12 (senão: `node tools/mirror-wp-media.mjs --lista …`).

### B1. Publicar a última versão [Claude]
`npm run deploy` (conta da Level) e `npm run test:gtm` (só as 2 falhas conhecidas da v2).

### B2. Anexar o domínio ao site [Você]
Cloudflare → **Workers e Pages → `level-eventos` → Configurações → Domínios e rotas → Adicionar → Domínio personalizado**:
A Cloudflare **não substitui** registro existente: dá o erro "Hostname already has externally managed DNS records (A, CNAME, etc). Delete them first". Por isso, para cada nome, apagar o registro e adicionar o domínio em seguida (o site fica fora do ar só nesse intervalo, de segundos a poucos minutos; o e-mail não é afetado):
1. DNS → Registros → apagar o **A `@` → `160.153.0.61`** → logo em seguida, Domínios e rotas → Adicionar `leveleventos.com.br`.
2. DNS → Registros → apagar o **CNAME `www` → `leveleventos.com.br`** → Adicionar `www.leveleventos.com.br`.
O certificado HTTPS é emitido sozinho (alguns minutos). Não mexer em MX, TXT, SRV nem nos outros CNAMEs.

### B3. Redirecionar `www` → sem `www` [Você]
**Regras → Redirecionamento → Criar regra**: *Nome do host igual a* `www.leveleventos.com.br` → **Dinâmico**: `concat("https://leveleventos.com.br", http.request.uri.path)`, **301**, preservar a *query string*.

### B3b. HTTP → HTTPS [Você]
**SSL/TLS → Certificados de borda → Sempre usar HTTPS: ligado.** Sem isso, `http://` responde 200 em vez de redirecionar (o WordPress redirecionava).

### B4. Publicar o GTM [Performance]
No mesmo momento de B2, para não ficar conversão sem registro.

### B5. Verificar [Claude + Você]
- [ ] `https://leveleventos.com.br/` abre o site novo; `http://` e `www` redirecionam (301) para `https://leveleventos.com.br/`.
- [ ] As 16 URLs do sitemap respondem 200; `/wp-content/uploads/…` redireciona para o CDN; `/tag/…`, `/category/…` vão para `/blog/`.
- [ ] `/corporativo-v2/` continua `noindex` e fora do sitemap (só sai com aprovação e n8n ajustado).
- [ ] Formulário real (aviso ao comercial antes): chegou no ME Eventos, na planilha e o WhatsApp saiu.
- [ ] GTM Preview: page_view, form_submit e whatsapp_click (checklist em `docs/gtm/LEIA-ME.md`).
- [ ] E-mail continua funcionando.

### B6. Depois [Você]
- Search Console: reenviar `https://leveleventos.com.br/sitemap-index.xml` e acompanhar erros nos primeiros dias.
- Manter o WordPress e a hospedagem da GoDaddy até o fim do período de segurança combinado com o cliente.

---

## Voltar atrás

| Situação | O que fazer |
|---|---|
| Problema de e-mail na Fase A | GoDaddy → nameservers de volta para `ns29`/`ns30.domaincontrol.com` |
| Problema no site na Fase B | Cloudflare → remover os dois domínios personalizados do Worker e recriar `A @ 160.153.0.61` e `CNAME www → leveleventos.com.br` (DNS only); **[Performance]** republica a versão anterior do GTM |
| Lead não chega ao CRM | o site não precisa voltar: corrigir o n8n (a v1 do WordPress usava o mesmo webhook) |
