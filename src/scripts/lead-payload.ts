// Mapeamento normalizado para o padrão exato de chaves do n8n.
// Compartilhado entre forms.ts (formulário da página) e WhatsAppWidget para que
// todo formulário do site envie os mesmos nomes de campo ao webhook.
export const keyMap: Record<string, string> = {
  nome: 'Nome',
  email: 'E-mail',
  'e-mail': 'E-mail',
  telefone: 'WhatsApp',
  whatsapp: 'WhatsApp',
  data: 'Data do evento',
  data_evento: 'Data do evento',
  'data do evento': 'Data do evento',
  tipo_evento: 'Tipo de evento',
  'tipo de evento': 'Tipo de evento',
  convidados: 'Convidados',
  empresa: 'Empresa',
  mensagem: 'Mensagem',
  detalhes_adicionais: 'Mensagem',
  'detalhes adicionais': 'Mensagem',
};

// Opções de "Tipo de evento" — fonte única compartilhada entre os formulários
// normais (formulário da página) e o popup de WhatsApp, para que todos ofereçam
// exatamente a mesma lista. Não inclui o placeholder "Selecione...".
// LEVEL: o `value` leva a mesma grafia, com acento, do formulário antigo do WordPress. O fluxo do n8n
// (Switch Tipo Evento e o mapa tipo_evento_id do CRM ME Eventos) compara com esses textos exatos:
// sem o acento, o lead não cai em nenhuma fila e o CRM recebe o tipo de evento vazio.
export const tipoEventoOptions: { value: string; label: string }[] = [
  { value: 'Aniversário',                          label: 'Aniversário' },
  { value: 'Aniversário debutante',                label: 'Aniversário debutante' },
  { value: 'Bodas',                                label: 'Bodas' },
  { value: 'Casamento',                            label: 'Casamento' },
  { value: 'Confraternização corporativa',         label: 'Confraternização corporativa' },
  { value: 'Confraternização social',              label: 'Confraternização social' },
  { value: 'Corporativo',                          label: 'Corporativo' },
  { value: 'Feiras e Exposições',                  label: 'Feiras e Exposições' },
  { value: 'Masterclass e Palestras',              label: 'Masterclass e Palestras' },
  { value: 'Mentorias e Treinamentos',             label: 'Mentorias e Treinamentos' },
  { value: 'Offsite corporativo',                  label: 'Offsite corporativo' },
  { value: 'Reuniões de Networking',               label: 'Reuniões de Networking' },
  { value: 'Workshops, Conferências e Seminários', label: 'Workshops, Conferências e Seminários' },
  { value: 'Outros',                               label: 'Outros' },
];

// Origem do lead a partir dos UTMs/click IDs. Os valores batem com as opções do campo
// "Campanha" do Voe (Meta, Google, LinkedIn, YouTube, TikTok, Pinterest). Sem anúncio = "Orgânico".
export function detectOrigem(tr: Record<string, string>): string {
  const s = (tr.utm_source || '').toLowerCase();
  const m = (tr.utm_medium || '').toLowerCase();
  const organico = /^(social|organic|organico|orgânico|bio|referral|email)$/.test(m) || /bio/.test((tr.utm_content || '').toLowerCase());
  if (tr.gclid || tr.gbraid || tr.wbraid) return 'Google';
  if (tr.ttclid) return 'TikTok';
  if (tr.fbclid) return 'Meta';
  if (!organico) {
    if (/^(google|adwords|googleads|google-ads|gads)$/.test(s)) return 'Google';
    if (/^(meta|facebook|fb|ig|instagram|an|msg|messenger)$/.test(s)) return 'Meta';
    if (/tiktok/.test(s)) return 'TikTok';
    if (/linkedin/.test(s)) return 'LinkedIn';
    if (/youtube/.test(s)) return 'YouTube';
    if (/pinterest/.test(s)) return 'Pinterest';
  }
  return 'Orgânico';
}

export const trackingParamKeys = [
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term',
  'utm_content', 'utm_id', 'gclid', 'gbraid', 'wbraid',
  'fbclid', 'ttclid', 'msclkid', 'sck',
  'fbc', 'fbp', 'external_id', 'event_id',
];

// Rótulo de origem do lead ("Fonte" no payload): "Landing page/<slug>", com a raiz como "home".
// Os parâmetros de tracking vão em campos próprios do payload, não no Fonte.
export function getPageSource(pathname: string): string {
  const slug = pathname.replace(/\/$/, '').split('/').filter(Boolean)[0];
  return `Landing page/${slug || 'home'}`;
}
