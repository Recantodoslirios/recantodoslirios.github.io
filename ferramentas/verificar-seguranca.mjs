// Verifica, antes de publicar, se o site não vai vazar dados.
// Procura: CPF/CNPJ, links iCal privados, tokens e chaves, e-mails, fotos com dados EXIF (GPS, aparelho).
// uso: node ferramentas/verificar-seguranca.mjs      (sai com erro se achar algo)
// Também roda sozinho antes de cada commit (gancho .git/hooks/pre-commit).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const IGNORAR = new Set(['.git', 'material', 'node_modules']);
const TEXTO = new Set(['.html', '.js', '.mjs', '.json', '.css', '.md', '.txt', '.xml', '.yml', '.yaml', '.ps1', '.svg', '.ics', '']);
const FOTO = new Set(['.jpg', '.jpeg', '.png', '.webp']);

const regras = [
  ['CPF', /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/],
  ['CNPJ', /\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/],
  ['Link iCal do Airbnb', /airbnb\.[a-z.]+\/calendar\/ical/i],
  ['Link iCal da Booking', /(admin\.booking\.com|ical\.booking\.com)/i],
  ['Link .ics com token', /https?:\/\/[^\s"']+\.ics\?[^\s"']*(t|token|s)=/i],
  ['Token do GitHub', /\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,}/],
  ['Chave da AWS', /\bAKIA[0-9A-Z]{16}\b/],
  ['Chave do Google', /\bAIza[0-9A-Za-z_-]{35}\b/],
  ['Chave privada', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['Senha escrita', /("|\b)(senha|password|passwd|secret)("|\b)\s*[:=]\s*["'][^"']{4,}/i],
  ['E-mail', /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/],
];
// e-mails que podem aparecer (créditos e exemplos públicos)
const EMAIL_OK = /noreply@|@example\.|@anthropic\.com/i;

const achados = [];
function andar(dir) {
  for (const nome of readdirSync(dir)) {
    if (IGNORAR.has(nome)) continue;
    const caminho = join(dir, nome), rel = relative(raiz, caminho).replace(/\\/g, '/');
    if (statSync(caminho).isDirectory()) { andar(caminho); continue; }
    if (rel === 'ferramentas/verificar-seguranca.mjs') continue;
    const ext = extname(nome).toLowerCase();
    if (FOTO.has(ext)) { foto(caminho, rel); continue; }
    if (!TEXTO.has(ext) || rel.includes('/vendor/')) continue;
    readFileSync(caminho, 'utf8').split(/\r?\n/).forEach((linha, i) => {
      for (const [nomeRegra, re] of regras) {
        const m = linha.match(re);
        if (!m) continue;
        if (nomeRegra === 'E-mail' && EMAIL_OK.test(m[0])) continue;
        achados.push(`${rel}:${i + 1}  ${nomeRegra}: ${m[0].slice(0, 60)}`);
      }
    });
  }
}
// JPEG com bloco EXIF (APP1 "Exif") ou PNG com eXIf: pode ter GPS e o modelo do celular
function foto(caminho, rel) {
  const b = readFileSync(caminho);
  const jpgExif = b[0] === 0xff && b[1] === 0xd8 && b.indexOf(Buffer.from('Exif\0\0')) !== -1 && b.indexOf(Buffer.from('Exif\0\0')) < 65536;
  const pngExif = b.slice(0, 8).toString('hex') === '89504e470d0a1a0a' && b.indexOf(Buffer.from('eXIf')) !== -1;
  if (jpgExif || pngExif) achados.push(`${rel}  Foto com dados EXIF (pode ter GPS): rode ferramentas/otimizar-foto.ps1`);
}

andar(raiz);
const pix = JSON.parse(readFileSync(join(raiz, 'content/config.json'), 'utf8')).pagamento?.pixChave || '';
if (/^\d{11}$|^\d{3}\.?\d{3}\.?\d{3}-?\d{2}$/.test(pix.trim())) achados.push('content/config.json  A chave Pix parece um CPF: use uma chave aleatória');
if (/^\d{14}$/.test(pix.trim().replace(/\D/g, '')) && /[\d./-]{14,18}/.test(pix)) achados.push('content/config.json  A chave Pix parece um CNPJ: prefira uma chave aleatória');

if (achados.length) {
  console.error('Verificação de segurança: encontrei ' + achados.length + ' ponto(s). Nada foi publicado.\n');
  achados.forEach(a => console.error('  - ' + a));
  console.error('\nSe for um falso alarme, ajuste ferramentas/verificar-seguranca.mjs.');
  process.exit(1);
}
console.log('Verificação de segurança: nada sensível encontrado.');
