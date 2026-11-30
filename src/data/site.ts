// Dados compartilhados do site da Level (réplica do tema do WordPress): contatos, menus e mídias.
import config from '../../config.json';

/** Arquivo da biblioteca do WordPress espelhado no CDN, no mesmo caminho (tools/mirror-wp-media.mjs). */
export const wp = (caminho: string) => `${config.media.cdn_base}/wp-content/uploads/${caminho}`;

export const contato = {
  email: 'contato@leveleventos.com.br',
  telefone: '(31) 97256-7159',
  telefoneLink: 'tel:+5531972567159',
  enderecoCurto: 'R. Vancouver, 100 - Jardim Canada, Nova Lima - MG',
  enderecoCompleto: 'R. Vancouver, 100 - Jardim Canada, Nova Lima - MG, 34007-722',
  instagram: 'https://www.instagram.com/leveleventosbh/',
  mapaEmbed:
    'https://maps.google.com/maps?q=R.%20Vancouver%2C%20100%20-%20Jardim%20Canada%2C%20Nova%20Lima%20-%20MG&t=m&z=16&output=embed&iwloc=near',
};

export const logos = {
  escuro: wp('2025/09/log.png'),
  branco: wp('2025/09/logo-branca.png'),
};

// Menu principal (cabeçalho e rodapé). BLOG apontava para /#blog, âncora que não existe: vai para /blog/.
export const menu = [
  { label: 'Home', href: '/' },
  { label: 'Sobre Nós', href: '/#sobre' },
  { label: 'Serviços', href: '/#servicos' },
  { label: 'Eventos', href: '/' },
  { label: 'Blog', href: '/blog/' },
  { label: 'Fale Conosco', href: '/#contato' },
];

export const rodapeServicos = [
  { label: 'Festas', href: '/#servicos' },
  { label: 'Aniversários', href: '/#servicos' },
  { label: 'Casamentos', href: '/#servicos' },
  { label: 'Formaturas', href: '/#servicos' },
  { label: 'Eventos Corporativos', href: '/#servicos' },
];

export const rodapeLevel = [
  { label: 'Sobre Nós', href: '/#sobre' },
  { label: 'Serviços', href: '/#servicos' },
  { label: 'Depoimentos', href: '/#depoimentos' },
];

// As páginas de categoria do WordPress viram 301 para /blog/ (public/_redirects): link direto, sem redirecionamento.
export const categoriaHref: Record<string, string> = {
  Blog: '/blog/',
  Notícias: '/blog/',
};

export const dataBR = (iso: string) => iso.split('-').reverse().join('/');

/** Link da página atual (o tema destaca: no menu, sublinhado cinza; no rodapé, branco com traço).
 *  Como no WordPress, "/#sobre" conta como página atual na Home. */
export const isAtual = (href: string, pathname: string) => href.split('#')[0] === pathname;
