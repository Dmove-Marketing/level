/**
 * conferir-dns.mjs — compara os registros DNS de leveleventos.com.br entre dois conjuntos de nameservers.
 *
 * Uso:
 *   node tools/conferir-dns.mjs <ns-novo-1> [<ns-novo-2>]            novo (Cloudflare) x GoDaddy
 *   node tools/conferir-dns.mjs <ns-novo-1> <ns-novo-2> --origem ns30.domaincontrol.com
 *   node tools/conferir-dns.mjs --atual                               o que o mundo enxerga agora (resolvedor 1.1.1.1)
 *
 * Só consulta (nenhuma escrita). Cada nome é perguntado direto ao nameserver, sem cache de resolvedor,
 * então dá para conferir a zona na Cloudflare ANTES de trocar os nameservers na GoDaddy.
 * Registros "proxied" (nuvem laranja) devolveriam IPs da Cloudflare: tem de estar tudo em DNS only.
 */
import dns from 'node:dns/promises';

const DOMINIO = 'leveleventos.com.br';
const args = process.argv.slice(2);
const iOrigem = args.indexOf('--origem');
const origemNs = iOrigem >= 0 ? args.splice(iOrigem, 2)[1] : 'ns29.domaincontrol.com';
const atual = args.includes('--atual');
const novos = args.filter((a) => !a.startsWith('--'));

// Nomes e tipos que existem (ou existiram) na zona da GoDaddy. Acrescente aqui se o painel mostrar outro.
const CONSULTAS = [
  ['@', 'A'], ['@', 'AAAA'], ['@', 'MX'], ['@', 'TXT'], ['@', 'CAA'],
  ['www', 'CNAME'], ['www', 'A'],
  ['autodiscover', 'CNAME'], ['email', 'CNAME'], ['lyncdiscover', 'CNAME'], ['sip', 'CNAME'],
  ['msoid', 'CNAME'], ['enterpriseregistration', 'CNAME'], ['enterpriseenrollment', 'CNAME'],
  ['_domainconnect', 'CNAME'],
  ['_dmarc', 'TXT'],
  ['selector1._domainkey', 'CNAME'], ['selector2._domainkey', 'CNAME'],
  ['_sip._tls', 'SRV'], ['_sipfederationtls._tcp', 'SRV'],
  ['ftp', 'A'], ['mail', 'A'], ['smtp', 'A'], ['webmail', 'A'], ['cpanel', 'A'],
];

async function resolvedor(nameservers) {
  const ips = [];
  for (const ns of nameservers) {
    try { ips.push(...(await dns.resolve4(ns))); } catch { console.error(`  (não consegui resolver o nameserver ${ns})`); }
  }
  if (!ips.length) throw new Error('nenhum nameserver respondeu');
  const r = new dns.Resolver({ timeout: 4000, tries: 2 });
  r.setServers(ips);
  return r;
}

async function perguntar(r, host, tipo) {
  const nome = host === '@' ? DOMINIO : `${host}.${DOMINIO}`;
  try {
    switch (tipo) {
      case 'A': return (await r.resolve4(nome)).sort();
      case 'AAAA': return (await r.resolve6(nome)).sort();
      case 'CNAME': return (await r.resolveCname(nome)).map((x) => x.replace(/\.$/, '').toLowerCase()).sort();
      case 'MX': return (await r.resolveMx(nome)).map((x) => `${x.priority} ${x.exchange.replace(/\.$/, '').toLowerCase()}`).sort();
      case 'TXT': return (await r.resolveTxt(nome)).map((x) => x.join('')).sort();
      case 'SRV': return (await r.resolveSrv(nome)).map((x) => `${x.priority} ${x.weight} ${x.port} ${x.name.replace(/\.$/, '').toLowerCase()}`).sort();
      case 'CAA': return (await r.resolveCaa(nome)).map((x) => `${x.critical} ${x.issue || x.issuewild || x.iodef}`).sort();
    }
  } catch (e) {
    if (['ENODATA', 'ENOTFOUND', 'NODATA', 'NXDOMAIN'].includes(e.code)) return [];
    // CNAME no nome: a consulta A volta com a cadeia; trate como "sem A próprio"
    return [`(erro ${e.code})`];
  }
  return [];
}

async function varrer(r) {
  const mapa = new Map();
  for (const [h, t] of CONSULTAS) {
    const v = await perguntar(r, h, t);
    if (v.length) mapa.set(`${h} ${t}`, v);
  }
  return mapa;
}

if (atual) {
  const r = new dns.Resolver(); r.setServers(['1.1.1.1']);
  const m = await varrer(r);
  for (const [k, v] of m) console.log(`${k.padEnd(32)} ${v.join('  |  ')}`);
  process.exit(0);
}

if (!novos.length) {
  console.error('Uso: node tools/conferir-dns.mjs <ns-cloudflare-1> [<ns-cloudflare-2>] [--origem ns30.domaincontrol.com]');
  process.exit(2);
}

const [rOrigem, rNovo] = await Promise.all([resolvedor([origemNs]), resolvedor(novos)]);
const [antigo, novo] = [await varrer(rOrigem), await varrer(rNovo)];

const chaves = [...new Set([...antigo.keys(), ...novo.keys()])].sort();
let diferencas = 0;
console.log(`\nOrigem: ${origemNs}   Novo: ${novos.join(', ')}\n`);
for (const k of chaves) {
  const a = (antigo.get(k) || []).join('  |  ');
  const n = (novo.get(k) || []).join('  |  ');
  if (a === n) { console.log(`  igual     ${k.padEnd(30)} ${a}`); continue; }
  diferencas++;
  console.log(`  DIFERENTE ${k.padEnd(30)}\n              GoDaddy:    ${a || '(não existe)'}\n              Cloudflare: ${n || '(não existe)'}`);
}
console.log(diferencas ? `\n${diferencas} diferença(s): corrija na Cloudflare antes de trocar os nameservers.` : '\nZona idêntica à da GoDaddy: pode trocar os nameservers.');
process.exit(diferencas ? 1 : 0);
