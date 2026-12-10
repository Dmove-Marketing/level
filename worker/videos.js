// Só roda em /videos/* (wrangler.jsonc > assets.run_worker_first).
// Os arquivos estáticos do Worker ignoram o cabeçalho Range e devolvem o arquivo inteiro; o Safari (iPhone)
// precisa de 206 Partial Content para tocar e avançar vídeo.
export default {
  async fetch(request, env) {
    const range = request.headers.get('Range');
    const headers = new Headers(request.headers);
    headers.delete('Range');
    const arquivo = await env.ASSETS.fetch(new Request(request.url, { method: request.method, headers }));
    if (arquivo.status !== 200) return arquivo;

    const saida = new Headers(arquivo.headers);
    saida.set('Accept-Ranges', 'bytes');
    const inteiro = () => new Response(arquivo.body, { status: 200, headers: saida });

    // um intervalo só: "bytes=a-b", "bytes=a-" ou "bytes=-n"; o resto recebe o arquivo inteiro
    const m = request.method === 'GET' && range?.match(/^bytes=(\d*)-(\d*)$/);
    if (!m || (!m[1] && !m[2])) return inteiro();
    const seVale = request.headers.get('If-Range');
    if (seVale && seVale !== arquivo.headers.get('ETag')) return inteiro();

    const dados = await arquivo.arrayBuffer();
    const total = dados.byteLength;
    const inicio = m[1] ? Number(m[1]) : Math.max(total - Number(m[2]), 0);
    const fim = m[1] && m[2] ? Math.min(Number(m[2]), total - 1) : total - 1;
    if (inicio >= total || inicio > fim) {
      return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${total}`, 'Accept-Ranges': 'bytes' } });
    }
    saida.set('Content-Range', `bytes ${inicio}-${fim}/${total}`);
    saida.set('Content-Length', String(fim - inicio + 1));
    return new Response(dados.slice(inicio, fim + 1), { status: 206, headers: saida });
  },
};
