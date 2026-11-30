/**
 * mirror-wp-media.mjs — espelha arquivos de /wp-content/uploads/ do WordPress no CDN da Dmove,
 * mantendo o mesmo caminho: <cdn_base>/wp-content/uploads/AAAA/MM/arquivo.ext
 *
 * Uso: node tools/mirror-wp-media.mjs 2026/03/foto.avif 2025/09/logo.png ...
 *      node tools/mirror-wp-media.mjs --lista caminhos.txt   (um caminho por linha)
 *
 * Baixa para _work/uploads/ (fora do git) e envia por scp ao servidor do CDN
 * (config.json > deploy.server). Arquivos que já estão no CDN são pulados.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const config = require('../config.json');

const WP = 'https://leveleventos.com.br/wp-content/uploads/';
const cdnBase = config.media.cdn_base.replace(/\/$/, '');
const slug = cdnBase.split('/').pop(); // "level"
const remoteRoot = `/var/www/media-storage/clients/${slug}/wp-content/uploads`;
const ssh = `${config.deploy.user}@${config.deploy.server}`;

let args = process.argv.slice(2);
if (args[0] === '--lista') args = fs.readFileSync(args[1], 'utf8').split(/\r?\n/);
const files = [...new Set(args.map((a) => a.trim().replace(/^.*\/wp-content\/uploads\//, '').replace(/[?#].*$/, '')).filter(Boolean))];
if (!files.length) {
  console.error('Uso: node tools/mirror-wp-media.mjs <AAAA/MM/arquivo> [...]');
  process.exit(1);
}

const pendentes = [];
for (const f of files) {
  const head = await fetch(`${cdnBase}/wp-content/uploads/${f}`, { method: 'HEAD' });
  if (head.ok) { console.log(`já no CDN  ${f}`); continue; }
  const local = path.join('_work/uploads', f);
  if (!fs.existsSync(local)) {
    const r = await fetch(WP + f);
    if (!r.ok) { console.error(`ERRO ${r.status} ao baixar ${f}`); process.exitCode = 1; continue; }
    fs.mkdirSync(path.dirname(local), { recursive: true });
    fs.writeFileSync(local, Buffer.from(await r.arrayBuffer()));
  }
  pendentes.push(f);
}

if (pendentes.length) {
  const dirs = [...new Set(pendentes.map((f) => `${remoteRoot}/${path.posix.dirname(f)}`))];
  execFileSync('ssh', ['-o', 'BatchMode=yes', ssh, `mkdir -p ${dirs.map((d) => `'${d}'`).join(' ')}`], { stdio: 'inherit' });
  for (const dir of [...new Set(pendentes.map((f) => path.posix.dirname(f)))]) {
    const doDir = pendentes.filter((f) => path.posix.dirname(f) === dir).map((f) => path.join('_work/uploads', f));
    execFileSync('scp', ['-q', ...doDir, `${ssh}:${remoteRoot}/${dir}/`], { stdio: 'inherit' });
  }
  execFileSync('ssh', ['-o', 'BatchMode=yes', ssh, `chmod -R 755 '/var/www/media-storage/clients/${slug}/wp-content'`], { stdio: 'inherit' });
  for (const f of pendentes) {
    const ok = (await fetch(`${cdnBase}/wp-content/uploads/${f}`, { method: 'HEAD' })).ok;
    console.log(`${ok ? 'enviado' : 'FALHOU '}    ${f}`);
    if (!ok) process.exitCode = 1;
  }
}
