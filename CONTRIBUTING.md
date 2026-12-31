# Como contribuir

Obrigado por ajudar. Issues e pull requests são bem-vindos em português ou inglês, e o [código de conduta](CODE_OF_CONDUCT.md) é curto. *Issues and pull requests in English are welcome too.*

## Rodar

Você precisa do [Node.js](https://nodejs.org) 18 ou mais novo. Não há etapa de build: edite um arquivo em `web/` e recarregue a página.

```sh
npm install
npm run dev
```

```sh
npm test
```

O endereço que aparece no terminal abre o editor, como para quem instala. A página inicial do site fica em `/index.html` no mesmo endereço.

## Onde fica cada coisa

| Pasta | O que faz |
|---|---|
| `bin`, `src` | O comando `myqr`, o servidor local e a marca no terminal |
| `web/index.html`, `web/home` | A página inicial do site, com a doação. Não vai no pacote do comando |
| `web/editor.html` | O editor, o mesmo no site e no comando |
| `web/js/keep.js` | Onde o trabalho fica guardado: no arquivo do computador ou no navegador |
| `web/js/content.js`, `web/js/list.js` | O que vai dentro do QR: link, WhatsApp, Pix, Wi-Fi, contato e lista |
| `web/js/qr` | O desenho: módulos, cantos, molduras, ícones e a cena final |
| `web/js/render` | A mesma cena em SVG, em canvas (PNG e JPG), em PDF e na folha A4 |
| `web/js/check.js`, `web/js/reading.js` | O teste de leitura e a busca por um ajuste |
| `web/js/share.js` | O arquivo `.myqr`: o que vai nele e o que é aceito ao abrir |
| `web/js/places.js` | A arte do cartaz, do cartão e da embalagem da prévia |
| `web/js/render/photo.js`, `web/photos` | As fotos dos produtos e a conta que imprime a arte nelas |
| `web/marca.svg`, `web/icon.svg` | O nome desenhado e o Q, que também é o ícone |
| `web/js/i18n` | Os idiomas |
| `web/js/ui`, `web/js/app.js` | A interface |
| `web/vendor`, `web/fonts` | Bibliotecas e fontes copiadas. Não edite: rode `npm run vendor` |
| `test` | A leitura de todas as opções visuais, o servidor e o motor |

## Criar um desenho

Um desenho novo é uma entrada a mais em um destes arquivos, e aparece sozinho no editor:

| Arquivo | O que recebe | O que devolve |
|---|---|---|
| `web/js/qr/body.js` | Uma função que diz se há módulo em `(x, y)` | O contorno dos módulos |
| `web/js/qr/eyes.js` | Nada | A borda ou o centro do canto, em volta de `(0, 0)` |
| `web/js/qr/frames.js` | O tamanho do QR, as cores e a frase | O tamanho total e o que desenhar em volta |

Tudo é medido em módulos, os quadradinhos do QR. Duas regras evitam surpresas:

- **Vazio é recorte, nunca tinta branca.** Assim o fundo transparente funciona.
- **Precisa abrir.** `npm test` desenha cada opção com um link curto, um longo, um Pix e um contato, e exige que as três leituras funcionem. Se a sua falhar, engrosse os traços ou aproxime a forma do quadrado cheio. Depois, escaneie com um celular.

Modelos prontos ficam em `web/js/style.js` e precisam ser lidos dentro de todas as molduras.

## Traduzir

O português é a própria chave: no código, `t('Exportar')`. Um idioma novo é um arquivo como `web/js/i18n/en.js` e uma linha em cada lista de `web/js/i18n/index.js`. Se você criar um texto e esquecer a tradução, `npm test` diz qual falta.

*To add a language, copy `web/js/i18n/en.js`, translate the values and register it in `web/js/i18n/index.js`.*

## Criar um tipo de conteúdo

É uma entrada em `KINDS`, em `web/js/content.js`: os campos a perguntar e uma função que devolve o texto do QR. O celular precisa entender esse texto sozinho, sem um serviço no meio. Ponha um caso em `test/conteudo.test.js`, que lê o QR de volta e compara.

## O que combina com o My QR

O My QR é para quem quer colar um link e sair com um arquivo bonito que funciona. Uma opção nova precisa merecer o lugar na tela, e nada pode mandar o que a pessoa escreve para fora do aparelho dela nem pôr um endereço no meio do caminho. Na dúvida, abra uma issue antes.

## Imagens do README

`npm run assets` redesenha as faixas do topo, a parede de exemplos e a capa que aparece ao compartilhar o site, com o próprio My QR. As capturas em inglês ficam em `assets/en`.

## Fotos dos produtos

O cartaz, o cartão e a embalagem são cenas 3D em `scripts/produtos`. Cada produto é fotografado com papel branco e com papel preto, e o editor calcula o resto. Para mudar a luz, o ângulo ou criar outro produto, você precisa do Python 3.13:

```sh
pip install bpy numpy pillow
cd scripts/produtos
python saco.py saco.npz
python estudio.py embalagem out=../../web/photos res=1400 spp=72
```

Sem `res` e `spp`, sai uma prova pequena em segundos. Um produto novo é uma função em `estudio.py` e uma entrada em `PLACES`, em `web/js/places.js`.

## O site

O site é a pasta `web` como ela está, sem build e sem servidor, na [Cloudflare Pages](https://pages.cloudflare.com). Cada merge na `main` publica sozinho, e cada pull request ganha um endereço de teste.

Para montar do zero, crie um projeto do Pages ligado a este repositório e deixe o campo de build vazio. A pasta publicada vem do `wrangler.jsonc`. O nome do projeto vira o endereço. Se ele mudar, troque `homepage` no `package.json` e rode `npm test`, que aponta os outros lugares, e `npm run assets`.

Para ver como a Cloudflare entrega, com o `web/_headers` e a página de erro:

```sh
npx wrangler pages dev
```

A chave Pix e o usuário do GitHub Sponsors ficam em `web/home/support.js`. Sem nenhum dos dois, a parte de doação não aparece.

## Lançar uma versão

1. Mude `version` no `package.json` e escreva as notas em `.github/releases/v1.2.0.md`.
2. Depois do merge na `main`, crie a tag `v1.2.0` e envie, ou [crie a versão pelo site](https://github.com/ikerbrandao/My-QR/releases/new) com essa tag.

O GitHub roda os testes, monta o `myqr.tgz` e anexa à versão em cerca de um minuto. O endereço de instalação do README sempre aponta para a mais nova.
