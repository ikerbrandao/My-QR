# My QR

Gera QR codes com a sua cara que abrem **direto** o site de destino. Roda no seu computador, sem conta, sem assinatura e sem página intermediária.

## Instalar

Você precisa do [Node.js](https://nodejs.org) 18 ou mais novo e do [Git](https://git-scm.com).

```bash
npm install -g git+https://github.com/ikerbrandao/My-QR.git
```

Enquanto o repositório for privado, o Git pede o login de uma conta do GitHub com acesso a ele. Para atualizar, rode o mesmo comando de novo. Para remover, `npm uninstall -g myqr`.

## Usar

```bash
myqr
```

O editor abre no navegador. Cole o link, ajuste a aparência e baixe. Para encerrar, aperte Ctrl+C no terminal.

Dá para abrir já com o link preenchido:

```bash
myqr https://meusite.com.br/promocao
```

| Opção | O que faz |
| --- | --- |
| `--porta 5000` | usa outra porta local (o padrão é 4747) |
| `--nao-abrir` | só mostra o endereço, sem abrir o navegador |
| `--ajuda` | lista as opções |

## O que dá para editar

- **Modelos**: nove estilos prontos, mais os que você salvar.
- **Moldura**: 23 formatos (etiqueta, balão, fita, pílula, barra, celular, claquete, redonda, sacola, xícara e outros), com frase, 13 fontes, tamanho e cores.
- **Forma**: 25 desenhos de módulo, cor única ou degradê linear e radial, fundo colorido ou transparente, margem e correção de erro.
- **Cantos**: 20 bordas e 22 centros, cada um com a sua cor.
- **Logo**: imagem sua (PNG, JPG, SVG, WebP) ou um dos 43 ícones, com tamanho, folga e limpeza do fundo em retângulo, círculo ou contorno.

Baixa em PNG, JPG, SVG e PDF. Os dois últimos são vetoriais e servem para qualquer tamanho de impressão.

## Teste de leitura

A cada mudança, o editor tenta ler o QR em três situações: normal, de longe, e torto com desfoque e pouca luz. Se a leitura ficar no limite, ele diz o motivo e, quando encontra um ajuste que resolve, oferece um botão para aplicar.

O teste não substitui o celular. Antes de imprimir em quantidade, escaneie uma prova no tamanho real.

## Onde ficam os seus dados

Tudo fica no seu computador, em `~/.myqr/dados.json`: o último link, o estilo atual e os estilos salvos. Nada é enviado para a internet.

O link gravado no QR não pode ser trocado depois de impresso. É a consequência de apontar direto: não existe um endereço no meio para redirecionar. Também não há contagem de leituras; se precisar, use um link com parâmetros `utm_` e veja no Analytics do seu site.

## Desenvolver

```bash
npm install
```

```bash
npm run dev
```

```bash
npm test
```

O app não tem dependências em tempo de execução nem etapa de build. As bibliotecas e fontes usadas ficam copiadas em `web/vendor` e `web/fonts`; depois de atualizar alguma no `package.json`, rode `npm run vendor`.

| Pasta | Conteúdo |
| --- | --- |
| `bin`, `src` | comando `myqr` e servidor local |
| `web/js/qr` | desenho: módulos, cantos, molduras e a cena final |
| `web/js/render` | saídas em SVG, canvas e PDF a partir da mesma cena |
| `web/js/ui`, `web/js/app.js` | interface |
| `test` | leitura de todas as opções visuais, servidor e motor |

Para criar um desenho novo, acrescente uma entrada em `body.js`, `eyes.js` ou `frames.js`. Ela aparece sozinha no editor, e os testes passam a cobrar que seja legível.

As licenças de terceiros estão em [THIRD_PARTY.md](THIRD_PARTY.md).
