// Roda depois do "astro build": escreve em dist/_redirects os 301 das mídias antigas do WordPress
// (/wp-content/uploads/…) para os arquivos que hoje moram no projeto.
// O mapa fixo é tools/midias-antigas.json. "asset:<arquivo>" = imagem de src/assets/images, cujo nome final
// em /_astro/ muda a cada build; por isso a regra é resolvida aqui, apontando para a maior versão gerada.
import fs from 'node:fs';

const MARCA = '# @midias-antigas';
const mapa = JSON.parse(fs.readFileSync(new URL('./midias-antigas.json', import.meta.url), 'utf8'));
const gerados = fs.readdirSync('dist/_astro').map((nome) => ({ nome, bytes: fs.statSync(`dist/_astro/${nome}`).size }));
const escapar = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const maior = (arquivo) => {
  const base = arquivo.replace(/\.[^.]+$/, '');
  const re = new RegExp(`^${escapar(base)}\\.[A-Za-z0-9_-]+\\.(avif|webp|jpe?g|png)$`);
  const candidatos = gerados.filter((g) => re.test(g.nome));
  // prefere o formato do original; entre eles, o maior arquivo
  const ext = arquivo.split('.').pop();
  const mesmoFormato = candidatos.filter((g) => g.nome.endsWith('.' + ext));
  return (mesmoFormato.length ? mesmoFormato : candidatos).sort((a, b) => b.bytes - a.bytes)[0]?.nome;
};

const regras = [];
const faltando = [];
for (const [antigo, destino] of Object.entries(mapa)) {
  let novo = destino;
  if (destino.startsWith('asset:')) {
    const nome = maior(destino.slice(6));
    if (!nome) { faltando.push(destino.slice(6)); continue; }
    novo = `/_astro/${nome}`;
  } else if (!fs.existsSync('dist' + destino)) { faltando.push(destino); continue; }
  regras.push(`${encodeURI('/wp-content/uploads/' + antigo)} ${encodeURI(novo)} 301`);
}

const arquivo = 'dist/_redirects';
const texto = fs.readFileSync(arquivo, 'utf8');
if (!texto.includes(MARCA)) throw new Error(`public/_redirects precisa da linha "${MARCA}"`);
fs.writeFileSync(arquivo, texto.replace(MARCA, regras.join('\n')));

console.log(`[redirects-midia] ${regras.length} regras de mídia antiga`);
if (faltando.length) console.warn(`[redirects-midia] sem arquivo no build (${new Set(faltando).size}):`, [...new Set(faltando)].slice(0, 10).join(', '));
