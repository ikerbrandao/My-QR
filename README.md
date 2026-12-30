<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.svg">
    <img src="assets/banner-light.svg" alt="My QR, ao lado de um QR code que muda de estilo e abre este repositório" width="560">
  </picture>
</p>

<p align="center">
  <b>Seu link, com a sua cara.</b><br>
  Um editor de QR codes que roda no seu computador e abre direto o seu site.
</p>

<p align="center">
  <a href="https://github.com/ikerbrandao/My-QR/actions/workflows/ci.yml"><img src="https://github.com/ikerbrandao/My-QR/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <a href="https://github.com/ikerbrandao/My-QR/releases/latest"><img src="https://img.shields.io/github/v/release/ikerbrandao/My-QR?color=000000&label=vers%C3%A3o" alt="Última versão"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/licen%C3%A7a-MIT-FFE53B" alt="Licença MIT"></a>
</p>

<p align="center">
  <b>Português</b> &nbsp; <a href="README.en.md">English</a>
</p>

<p align="center">
  <img src="assets/tour.gif" alt="Digitando myqr no terminal, colando um link, trocando de modelo, pondo um ícone e uma moldura, vendo o resultado sobre papel kraft e baixando" width="860">
</p>

Muitos geradores de QR code bonito cobram assinatura e gravam no desenho o endereço deles, não o seu. Quem escaneia passa por uma página no meio do caminho, e o que você já imprimiu depende de o serviço continuar no ar.

O My QR grava o seu link no próprio desenho. Você digita `myqr`, cola o endereço, escolhe a aparência e baixa.

## Instalar

Você precisa do [Node.js](https://nodejs.org) 18 ou mais novo. No Windows, no macOS ou no Linux:

```sh
npm install -g https://github.com/ikerbrandao/My-QR/releases/latest/download/myqr.tgz
```

Depois digite `myqr`. É só isso: são 1,1 MB, sem outras dependências.

<details>
<summary>Atualizar, desinstalar e usar a versão em desenvolvimento</summary>

<br>

Para atualizar, rode o comando de instalação de novo. Seus estilos continuam lá.

Para desinstalar, `npm uninstall -g myqr`. Seus estilos ficam na pasta `.myqr`, dentro da sua pasta de usuário, e você pode apagá-la também.

Para usar o que ainda não virou versão, com o [Git](https://git-scm.com) instalado:

```sh
npm install -g git+https://github.com/ikerbrandao/My-QR.git
```

</details>

## Usar

1. **Cole** o link. Ele pode ser do seu site, do cardápio, do Instagram ou de um formulário.
2. **Escolha** um modelo pronto e mude o que quiser. Qualquer mudança no visual pode ser desfeita.
3. **Baixe** em PNG, JPG, SVG ou PDF.

`myqr meusite.com.br` já abre com o link preenchido. Para encerrar, aperte Ctrl+C no terminal.

| Opção | O que faz |
|---|---|
| `--porta 5000` | Usa outra porta local. O padrão é 4747 |
| `--nao-abrir` | Só mostra o endereço, sem abrir o navegador |
| `--ajuda` | Lista as opções |

## O que sai daqui

<img src="assets/exemplos.png" alt="Oito QR codes: com ícone de planta, dentro de uma xícara, com fita, com câmera, numa claquete, azul como azulejo, com etiqueta e em rótulo redondo" width="100%">

Aponte a câmera: os oito abrem este repositório. São os modelos que já vêm prontos, alguns com um ícone no meio.

| Parte | O que dá para mudar |
|---|---|
| **Moldura** | 23 formatos, da etiqueta à xícara, com a sua frase em 13 fontes |
| **Forma** | 25 desenhos, cor única ou degradê, fundo colorido ou transparente |
| **Cantos** | 20 bordas e 22 centros, cada um com a sua cor |
| **Logo** | A sua imagem ou um de 43 ícones. O My QR abre espaço em volta e pode vestir o QR com as cores dela |

Gostou de um resultado? Salve como estilo e use de novo com outro link.

## Bonito, e abre

<img src="assets/teste.png" alt="Um QR code com cantos claros demais: o teste leu de perto, não leu de longe nem na sombra, e oferece escurecer as cores" width="49%"> <img src="assets/kraft.png" alt="Um QR code transparente visto sobre papel kraft, com leitura boa nas três situações" width="49%">

Enfeitar um QR code pode estragá-lo, e você só descobriria depois de imprimir. Por isso, a cada mudança, um leitor de verdade tenta abrir o seu: de perto, de longe, e torto na sombra. Você vê as três imagens e o resultado de cada uma.

**Não leu?** O My QR diz o motivo e, se encontra um ajuste que resolve, oferece num botão.

**Vai colar em papel kraft ou num fundo preto?** Escolha em **Ver sobre**, e o teste passa a valer para aquele material.

O teste não substitui o celular. Antes de imprimir em quantidade, escaneie uma prova no tamanho real.

## Qual arquivo baixar

| Formato | Bom para |
|---|---|
| **PNG** | Redes sociais, documentos e quase tudo. Aceita fundo transparente |
| **SVG** | Editar no Illustrator, no Figma ou no Canva, e imprimir em qualquer tamanho |
| **PDF** | Mandar para a gráfica. Também é vetor, em página de 10 cm |
| **JPG** | Onde o PNG não é aceito |

A tela diz o menor tamanho em que vale a pena imprimir e até onde o PNG continua nítido.

## Por que é bom de usar

- **Direto.** O link que você cola é o que o celular abre. Se você colar um encurtador, o My QR avisa que há alguém no meio.
- **Seu.** Sem conta, sem assinatura, sem marca d'água. O QR code não expira.
- **Particular.** Tudo acontece no seu computador, e nada do que você faz é enviado para a internet. Depois de instalado, funciona sem conexão.
- **Nítido.** Módulos, molduras e letras são desenhados como vetor, sem emendas entre os quadradinhos.
- **Leve.** Nenhuma dependência para rodar, nada para configurar.

## Perguntas

<details>
<summary><b>Posso trocar o link depois de imprimir?</b></summary>
<br>

Não. O link está no próprio desenho, e é por isso que ninguém fica no meio. Se o destino pode mudar, use um endereço do seu site que você possa redirecionar, como `meusite.com.br/promo`.

</details>

<details>
<summary><b>Dá para saber quantas pessoas escanearam?</b></summary>
<br>

O My QR não conta, porque a leitura não passa por ele. Ponha parâmetros no link, como `?utm_source=cartaz`, e veja as visitas nas estatísticas do seu site.

</details>

<details>
<summary><b>Qual o menor tamanho para imprimir?</b></summary>
<br>

Uns 2 cm, para quem lê com o celular na mão. Para ler de longe, conte um centímetro de largura para cada dez de distância: um cartaz lido a 2 metros pede 20 cm. Links curtos deixam os quadradinhos maiores e ajudam bastante.

</details>

<details>
<summary><b>Por que ele diz que as cores têm pouco contraste?</b></summary>
<br>

A câmera precisa separar o desenho do fundo, e amarelo ou verde-claro sobre branco quase somem na sombra. Escureça um pouco a cor, ou aceite a sugestão do botão. Desenho claro sobre fundo escuro também é arriscado: alguns celulares não leem.

</details>

<details>
<summary><b>O PowerShell diz que a execução de scripts foi desabilitada</b></summary>
<br>

É uma regra do Windows que atinge o `npm`, não o My QR. Abra o Prompt de Comando (`cmd`) e rode o mesmo comando lá, ou escreva `npm.cmd` e `myqr.cmd` no lugar de `npm` e `myqr`.

</details>

<details>
<summary><b>Por que não é só <code>npm install -g myqr</code>?</b></summary>
<br>

Porque esse nome já pertence a outro projeto no npm, sem relação com este. Use o endereço completo da instalação.

</details>

<details>
<summary><b>Posso usar os QR codes no meu negócio?</b></summary>
<br>

Pode. O que você cria é seu, e as fontes incluídas permitem uso comercial. Os logotipos de marcas, como os do WhatsApp e do Instagram, pertencem aos donos e seguem as regras deles.

</details>

<details>
<summary><b>Onde o My QR guarda as coisas?</b></summary>
<br>

Num arquivo só, `.myqr/dados.json`, na sua pasta de usuário: o último link, o estilo atual e os que você salvou. Para guardar em outro lugar, defina a variável de ambiente `MYQR_HOME`.

</details>

## Contribuir

Problemas, ideias e desenhos novos são bem-vindos nas [issues](https://github.com/ikerbrandao/My-QR/issues). Uma moldura ou uma forma nova é uma função em um arquivo: ela aparece sozinha no editor, e os testes conferem se dá para ler. O [CONTRIBUTING.md](CONTRIBUTING.md) mostra o caminho.

Se o My QR livrou você de mais uma assinatura, uma estrela ajuda outras pessoas a encontrá-lo.

## Obrigado

Ao [ZXing-C++](https://github.com/zxing-cpp/zxing-cpp) e ao [zxing-wasm](https://github.com/Sec-ant/zxing-wasm), que fazem o teste de leitura, ao [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator), ao [opentype.js](https://github.com/opentypejs/opentype.js), aos ícones [Phosphor](https://phosphoricons.com) e à fonte [Gabarito](https://fonts.google.com/specimen/Gabarito). As licenças estão em [THIRD_PARTY.md](THIRD_PARTY.md).

O My QR é distribuído sob a [licença MIT](LICENSE). QR Code é marca registrada da DENSO WAVE INCORPORATED.
