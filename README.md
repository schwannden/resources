# Between the Lines

[繁體中文](README.zh-TW.md) · [Visit the site](https://resources.schwannden.com/en/) · [Open the Poetry Reader](https://resources.schwannden.com/en/poetry/)

[![Checks and publishing](https://github.com/schwannden/resources/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/schwannden/resources/actions/workflows/ci.yml)

I make interactive essays, illustrations and small web apps. This is where I publish them. Each project lives in one folder and gets a shareable URL in Traditional Chinese and English.

[![Between the Lines, apps and widgets by Schwannden](public/og-image-en.png)](https://resources.schwannden.com/en/)

The first project is [The Poetry Reader](src/resources/poetry/). Follow along with 27 English recordings, tap a word for a note or browse manuscripts and early editions. Change language at any point to read the same passage in the other edition. The directory and all apps remember that choice together.

## Run locally

Use Node.js `24.18.0` and npm `11.16.0`.

```sh
npm ci
npx playwright install chromium
npm run dev
```

Open [the English directory](http://localhost:4321/en/) or [the Traditional Chinese directory](http://localhost:4321/).

## Use the brand kit

Run `npm run brand:kit` after setup. Open `.local/brand-kit/index.html` for outlined logos, light and dark colors, fonts, icons, sharing cards and rights. The [brand and design guide](docs/brand.md) covers directory and app layouts and how to regenerate and check artwork.

## Publish an HTML project

```sh
npm run new:resource -- moon-phases ./moon-phases.html
```

Omit the file to start with the [working Word Counter](test/fixtures/html-widget/resources/word-counter/). The command creates a draft under `src/resources/moon-phases/` and leaves the original file alone.

1. Edit the two titles and descriptions in `resource.yaml`. Adapt the HTML to the [shared language setting](docs/adding-a-resource.md#translate-the-html).
2. Set `status: published` locally and restart Astro. Try `/moon-phases/` and `/en/moon-phases/`.
3. Run `npm run validate` and open a pull request. A checked merge to `main` publishes the site.

Astro builds the directory, metadata, navigation and sitemap from the manifests. Use an [Astro component or immersive layout](docs/adding-a-resource.md#write-a-native-astro-page) when the project needs its own interface or nested pages.

## Project guides

[Author a resource](docs/adding-a-resource.md) · [Architecture](docs/architecture.md) · [Development](docs/development.md) · [Testing](docs/testing.md) · [Publishing and recovery](docs/publishing.md)

[Contributions](CONTRIBUTING.md) and translation corrections are welcome. Please follow the [code of conduct](CODE_OF_CONDUCT.md) and [report security concerns privately](SECURITY.md).

## Licensing

The [MIT license](LICENSE) covers reusable code and configuration. See [content rights](CONTENT-LICENSE.md) and [third-party notices](THIRD-PARTY-NOTICES.md) before reusing the name, artwork, text, recordings or fonts.
