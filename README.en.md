<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.svg">
    <img src="assets/banner-light.svg" alt="My QR, next to a QR code that changes its style and opens this repository" width="560">
  </picture>
</p>

<p align="center">
  <b>Your link, your look.</b><br>
  A QR code editor that runs on your computer and opens your site directly.
</p>

<p align="center">
  <a href="https://github.com/ikerbrandao/My-QR/actions/workflows/ci.yml"><img src="https://github.com/ikerbrandao/My-QR/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <a href="https://github.com/ikerbrandao/My-QR/releases/latest"><img src="https://img.shields.io/github/v/release/ikerbrandao/My-QR?color=000000&label=release" alt="Latest release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-FFE53B" alt="MIT license"></a>
</p>

<p align="center">
  <a href="README.md">Português</a> &nbsp; <b>English</b>
</p>

<p align="center">
  <img src="assets/tour.gif" alt="Typing myqr in a terminal, pasting a link, trying models, adding an icon and a frame, seeing it on kraft paper and downloading" width="860">
</p>

Many generators of good-looking QR codes charge a subscription and store their own address in the drawing, not yours. Whoever scans it goes through a page in between, and what you have already printed depends on that service staying online.

My QR stores your link in the drawing itself. You type `myqr`, paste the address, choose how it looks and download.

> The editor is in Portuguese for now. The controls are mostly pictures, so it is easy to find your way around. An English version would be a very welcome contribution.

## Install

You need [Node.js](https://nodejs.org) 18 or newer. On Windows, macOS or Linux:

```sh
npm install -g https://github.com/ikerbrandao/My-QR/releases/latest/download/myqr.tgz
```

Then type `myqr`. That is the whole setup: 1.1 MB and no other dependencies.

<details>
<summary>Update, uninstall and the development version</summary>

<br>

To update, run the install command again. Your styles stay where they are.

To uninstall, `npm uninstall -g myqr`. Your styles are in the `.myqr` folder inside your user folder, which you can delete too.

For what is not in a release yet, with [Git](https://git-scm.com) installed:

```sh
npm install -g git+https://github.com/ikerbrandao/My-QR.git
```

</details>

## Use

1. **Paste** the link: your site, a menu, a profile, a form.
2. **Choose** a ready-made model and change what you like. Any change to the look can be undone.
3. **Download** as PNG, JPG, SVG or PDF.

`myqr mysite.com` opens with the link filled in. Press Ctrl+C in the terminal to quit.

| Option | What it does |
|---|---|
| `--port 5000` | Uses another local port. The default is 4747 |
| `--no-open` | Only shows the address, without opening the browser |
| `--help` | Lists the options |

## What comes out

<img src="assets/exemplos.png" alt="Eight QR codes: with a plant icon, inside a mug, with a ribbon, with a camera, on a clapperboard, blue like a tile, with a label and as a round seal" width="100%">

Point your camera at them: all eight open this repository. These are the models it comes with, some with an icon in the middle.

| Part | What you can change |
|---|---|
| **Frame** | 23 shapes, from a label to a mug, with your own words in 13 fonts |
| **Shape** | 25 patterns, one color or a gradient, colored or transparent background |
| **Corners** | 20 borders and 22 centers, each with its own color |
| **Logo** | Your image or one of 43 icons. My QR clears the space around it and can dress the code in its colors |

Like the result? Save it as a style and use it again with another link.

## Good-looking, and it scans

<img src="assets/teste.png" alt="A QR code whose corners are too light: the test read it up close, but not from afar or in the shade, and offers to darken the colors" width="49%"> <img src="assets/kraft.png" alt="A transparent QR code seen on kraft paper, read well in all three situations" width="49%">

Decorating a QR code can break it, and you would only find out after printing. So on every change a real reader tries to open yours: up close, from afar, and tilted in the shade. You see the three pictures and how each one went.

**It did not read?** My QR says why and, if it finds a change that solves it, offers it on a button.

**Going on kraft paper, or on black?** Pick it at the top of the preview, under **Ver sobre** ("see it on"), and the test uses that material.

The test does not replace a phone. Before printing many, scan a proof at its real size.

## Which file to download

| Format | Good for |
|---|---|
| **PNG** | Social media, documents and almost everything. Can be transparent |
| **SVG** | Editing in Illustrator, Figma or Canva, and printing at any size |
| **PDF** | Sending to a print shop. Also a vector, on a 10 cm page |
| **JPG** | Places that do not take PNG |

## Why it feels good

- **Direct.** The link you paste is the one the phone opens. If you paste a shortener, My QR tells you that somebody is in between.
- **Yours.** No sign-up, no subscription, no watermark. The QR code does not expire.
- **Private.** Everything happens on your computer, and nothing you do is sent to the internet. Once installed, it works offline.
- **Sharp.** Modules, frames and letters are drawn as vectors, with no seams between the squares.
- **Light.** Nothing else to install, nothing to configure.

## Questions

<details>
<summary><b>Can I change the link after printing?</b></summary>
<br>

No. The link is in the drawing itself, which is why nobody is in between. If the destination may change, use an address of your own site that you can redirect, such as `mysite.com/promo`.

</details>

<details>
<summary><b>Can I see how many people scanned it?</b></summary>
<br>

My QR does not count, because scans do not go through it. Add parameters to the link, such as `?utm_source=poster`, and look at the visits in your site's analytics.

</details>

<details>
<summary><b>How small can I print it?</b></summary>
<br>

About 2 cm, for someone holding the phone near it. To be read from afar, count one centimeter of width for every ten of distance: a poster read from 2 meters needs 20 cm. Short links make the squares larger and help a lot.

</details>

<details>
<summary><b>PowerShell says that running scripts is disabled</b></summary>
<br>

That is a Windows rule that affects `npm`, not My QR. Open the Command Prompt (`cmd`) and run the same command there, or type `npm.cmd` and `myqr.cmd` instead of `npm` and `myqr`.

</details>

<details>
<summary><b>Why is it not just <code>npm install -g myqr</code>?</b></summary>
<br>

That name already belongs to another project on npm, unrelated to this one. Use the full address above.

</details>

<details>
<summary><b>Can I use the QR codes in my business?</b></summary>
<br>

Yes. What you make is yours, and the fonts that come with it allow commercial use. Brand logos, such as those of WhatsApp and Instagram, belong to their owners and follow their rules.

</details>

<details>
<summary><b>Where does My QR keep its things?</b></summary>
<br>

In a single file, `.myqr/dados.json`, in your user folder: the last link, the current style and the ones you saved. To keep it elsewhere, set the environment variable `MYQR_HOME`.

</details>

## Contributing

Bug reports, ideas and new drawings are welcome in the [issues](https://github.com/ikerbrandao/My-QR/issues), in English or Portuguese. A new frame or shape is one function in one file: it shows up in the editor by itself, and the tests check that it can be read. [CONTRIBUTING.md](CONTRIBUTING.md) shows the way.

If My QR saved you from one more subscription, a star helps other people find it.

## Thanks

To [ZXing-C++](https://github.com/zxing-cpp/zxing-cpp) and [zxing-wasm](https://github.com/Sec-ant/zxing-wasm), which run the reading test, to [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator), to [opentype.js](https://github.com/opentypejs/opentype.js), to the [Phosphor](https://phosphoricons.com) icons and to the [Gabarito](https://fonts.google.com/specimen/Gabarito) typeface. Their licenses are in [THIRD_PARTY.md](THIRD_PARTY.md).

My QR is released under the [MIT license](LICENSE). QR Code is a registered trademark of DENSO WAVE INCORPORATED.
