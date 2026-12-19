# Site Recanto dos Lírios

Site dos estúdios Recanto dos Lírios (São José/SC), feito com HTML, CSS e JavaScript, sem etapa de build. Todo o conteúdo editável fica em `content/*.json`.

## Ver no computador

```powershell
powershell -ExecutionPolicy Bypass -File ferramentas\servidor-local.ps1
```

Abra http://localhost:8080.

## Publicar (GitHub Pages, grátis)

Endereço planejado: **https://recantodoslirios.github.io**. Para ter esse endereço:

1. Crie no GitHub uma organização (ou conta) chamada `recantodoslirios`.
2. Crie nela o repositório público `recantodoslirios.github.io` e envie esta pasta (`git push`).
3. Em **Settings → Pages**, escolha "Deploy from a branch", com a branch `main` e a pasta `/ (root)`.

Para atualizar o site: `git add -A; git commit -m "Atualiza o site"; git push`. Antes de cada commit, o verificador de segurança roda sozinho (veja "Segurança"). O GitHub publica em cerca de 1 minuto.

Domínio próprio (opcional, pago, cerca de R$ 40 por ano no registro.br): o `recantodoslirios.com.br` já pertence a outro negócio. Estavam livres em dezembro de 2026, por exemplo, `recantodosliriossc.com.br` e `recantodosliriosfloripa.com.br`. Depois de registrar, configure-o em **Settings → Pages → Custom domain** e troque o endereço em `content/config.json` (dominio), `sitemap.xml`, `robots.txt` e nas tags `canonical`/`og:image` das páginas.

## O que editar e onde

| O quê | Arquivo |
|---|---|
| WhatsApp, Instagram, endereço, coordenadas, check-in/out, chave Pix | `content/config.json` |
| Textos, fotos, comodidades, capacidade, preço e estadia mínima dos estúdios | `content/estudio.json` |
| Datas ocupadas (aparecem riscadas no calendário) | `content/disponibilidade/estudio-1.json` e `estudio-2.json` |
| Mapa, praias, passeios, distâncias e créditos das fotos | `content/entorno.json` |
| Reels do Instagram | `content/reels.json` |
| Avaliações reais (primeiro nome apenas) | `content/depoimentos.json` |

Fotos novas: reduza antes de colocar no site:

```powershell
powershell -ExecutionPolicy Bypass -File ferramentas\otimizar-foto.ps1 -Origem "C:\caminho\foto.jpg" -Destino assets\img\nome-da-foto.jpg
```

## Calendário

O site não se conecta ao Airbnb nem à Booking. O calendário mostra como ocupadas as datas marcadas à mão em `content/disponibilidade/estudio-1.json` e `estudio-2.json`:

```json
{ "unidade": "estudio-1", "bloqueios": [ { "inicio": "2027-01-10", "fim": "2027-01-13" } ] }
```

`fim` é o dia da saída, que fica livre para a próxima entrada. Sem datas marcadas, o hóspede escolhe as datas e envia a consulta pelo WhatsApp; nada é reservado automaticamente.

Os 2 estúdios são iguais, mas cada um tem o seu arquivo. No site, o hóspede escolhe 1 ou 2 estúdios:
- **1 estúdio:** a data só aparece ocupada quando os 2 estão ocupados.
- **2 estúdios:** a data aparece ocupada se qualquer um estiver ocupado.

## Pagamento

- `/pagamento/`: página do hóspede, com QR Code Pix e copia e cola já com o valor (padrão BR Code do Banco Central).
- `/pagamento/gerar/`: uso da anfitriã. Monta a mensagem de cobrança com o link. Fica fora do Google (`robots.txt` e `noindex`).

Enquanto `pagamento.pixChave` estiver vazio em `content/config.json`, a página do hóspede só avisa que o pagamento é combinado pelo WhatsApp.

## Segurança

O site é estático: não tem banco de dados, login, painel nem formulário que grave dados. Os formulários só abrem o WhatsApp. Não há o que invadir no próprio site; o ponto a proteger é a conta do GitHub que publica.

**Já está no site:**
- Política de segurança de conteúdo (CSP) em todas as páginas: o navegador só roda scripts do próprio site, do Leaflet (mapa) e do Instagram, o que bloqueia código injetado.
- Verificação de integridade (SRI) no Leaflet: se o arquivo do mapa for alterado no servidor de origem, o navegador não o executa.
- Proteção contra o site ser aberto dentro de outro site (clickjacking).
- Política de referência: outros sites não recebem o endereço completo das páginas (como o link de pagamento com valor e nome).
- A chave Pix vem só de `content/config.json`. Um link de pagamento adulterado pode mudar o valor mostrado, mas nunca a chave que recebe o dinheiro. Confira sempre o nome do recebedor no app do banco.
- Fotos reduzidas por `ferramentas/otimizar-foto.ps1`, que apaga os dados EXIF (GPS e modelo do celular).
- `material/` (o que a anfitriã enviou) não vai para o GitHub (`.gitignore`).

**Verificador de dados sensíveis:** `node ferramentas/verificar-seguranca.mjs` procura CPF, CNPJ, links iCal, tokens, senhas, e-mails e fotos com EXIF. Roda sozinho antes de cada commit e bloqueia o commit se achar algo.

**Regras:**
- O repositório é público: nunca coloque CPF (use chave Pix aleatória), endereço de e-mail pessoal, senha ou token em arquivos.
- Ative a verificação em duas etapas (2FA) em toda conta do GitHub com acesso ao repositório.
- Não dê acesso de escrita ao repositório a quem não precisa.
- A branch `main` tem proteção contra apagar e reescrever o histórico (force-push).

## Créditos das fotos dos passeios

As fotos de `assets/img/passeios/` vêm do Wikimedia Commons, com licenças livres (CC BY, CC BY-SA, CC0 e domínio público). Autor e licença de cada uma estão em `content/entorno.json` e aparecem embaixo de cada foto na página de passeios. Se trocar uma foto, troque também o crédito. Cada foto tem também uma versão leve para o celular, com `-800` no nome (por exemplo `sao-jose-beira-mar-800.jpg`). Gere com `ferramentas\otimizar-foto.ps1 -Max 800`.

## Estrutura

```
index.html                 Página inicial
estudios/                  Página dos estúdios (galeria, comodidades, calendário)
passeios/                  São José, Florianópolis e Palhoça, com distâncias
pagamento/, pagamento/gerar/
content/                   Conteúdo editável (JSON)
assets/css, assets/js      Estilo e comportamento
assets/img                 Fotos (passeios/ = fotos livres com crédito)
ferramentas/               Servidor local, otimizador de fotos e verificador de segurança
material/                  Material recebido da anfitriã (não vai para o GitHub)
```
