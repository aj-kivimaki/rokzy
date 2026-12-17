# Brand assets

How the official ROKZY EVENTS logo is turned into the site's logo images, favicons and
Open Graph image.

## Source

| File                                 | What it is                                                                  |
| ------------------------------------ | --------------------------------------------------------------------------- |
| `brand/source/rokzy-events-logo.png` | The client's original logo, **unchanged**. 1024×1024 RGB PNG, no alpha. Not deployed. |
| `src/brand/brandAssets.json`         | Single source of truth: source checksum, crop, widths, output paths.        |
| `scripts/generate-brand-assets.mjs`  | Generates the deployable assets in `public/` (uses `sharp`, a dev dependency). |

The original contains the emblem (circle, `ROKZY` / `EVENTS` wordmark and waveforms)
and the Finnish tagline _Tapahtumia, jotka tuntuu_ in script. The site uses the
**emblem without the tagline** everywhere, so the same image works on Finnish and
English pages; the slogan is HTML text on the home page, where it stays accessible and
translatable.

Only a PNG is available. An official **SVG, AI or EPS** source would allow sharper
small sizes and a crisp SVG favicon; ask the client for one.

## Rules

- The artwork is only **cropped, scaled and padded**. It is never redrawn, recoloured,
  retouched or combined with new elements. No monogram or symbol is derived from it.
- The emblem crop (974×578 from x 25, y 124) is the artwork's ink bounds plus a uniform
  16 px margin, ending above the tagline.
- The logo has its own near-black background (measured `#010101`). Padding in the
  Open Graph image and icons uses that colour, so there is no visible seam. On the
  site's `#000` background the difference is imperceptible, so no transparent cut-out
  is made.
- Colour tokens are unchanged. For reference, the logo's rose is about `#783858`
  (embossed, so it varies); `--color-accent` is `#8f3f63`.

## Generated assets

| Path (under `public/`)                      | Size          | Use                                                   |
| ------------------------------------------- | ------------- | ----------------------------------------------------- |
| `logos/rokzy-events-emblem-{160…974}.webp`  | 6 widths      | `<Logo>` `srcset` (home hero, footer, bottom bar, 404) |
| `logos/rokzy-events-og.jpg`                 | 1200×630      | Default `og:image` (emblem centred)                   |
| `favicon.ico`                               | 16, 32, 48 px | Browser tab icon                                      |
| `logos/icon-192.png`                        | 192×192       | High-resolution icon (`<link rel="icon">`)            |
| `apple-touch-icon.png`                      | 180×180       | iOS home screen; also the path iOS requests by default |

The favicons are **temporary**: the full emblem is used at every size and is not
legible at 16–32 px. Replace them when the client supplies an official favicon or
monogram.

## Regenerating

```sh
npm run brand:assets              # write public/ assets
npm run brand:assets -- --check   # fail if committed assets differ from a fresh run
```

The script verifies the source's SHA-256 first. If the client supplies a new logo:
replace the source file, review the crop in `brandAssets.json` (the bounds will
differ), update the checksum, regenerate and commit the outputs. Output is
byte-identical for a given `sharp`/libvips version; after upgrading `sharp`, rerun the
script and commit any changes. `scripts/brandAssets.test.ts` checks the checksum,
dimensions, formats, size budgets and the `--check` result.

## Where they are used

- `src/components/shared/Logo.tsx`: `<img>` with `srcset`, `sizes`, intrinsic
  `width`/`height` (no layout shift) and `alt="ROKZY EVENTS"`. The home logo is the
  page's `<h1>` content and has `fetchpriority="high"`. Inside the home link
  (`HomeLogoLink`) the image is decorative (`alt=""`) because the link has its own
  accessible name.
- `index.html`: icon links, copied into every prerendered page.
- `src/seo/pageMeta.ts`: `og:image` with width, height, type and localised alt text
  for every page without its own image. Event and service pages with an image use
  their image.
- Not yet used: the email templates (`EMAIL_LOGO_URL`) need an absolute HTTPS URL on
  the production domain, which is not decided.
