#!/usr/bin/env node
/**
 * Generates the deployable logo assets in public/ from the client's original logo in
 * brand/source/. Run after the source or src/brand/brandAssets.json changes:
 *
 *   npm run brand:assets           write the assets
 *   npm run brand:assets -- --check  verify the committed assets match a fresh run
 *
 * The artwork is only cropped, scaled and padded – never redrawn, recoloured or
 * retouched. Padding uses the source's own background colour (`background` in the
 * config), so padded areas join the artwork without a visible seam.
 *
 * Output is deterministic for a given sharp/libvips version. The source file's SHA-256
 * is verified first, so the original is known to be unchanged.
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const config = JSON.parse(await readFile(path.join(ROOT, 'src/brand/brandAssets.json'), 'utf8'));
const checkOnly = process.argv.includes('--check');

const source = await readFile(path.join(ROOT, config.source.file));
const hash = createHash('sha256').update(source).digest('hex');
if (hash !== config.source.sha256) {
  throw new Error(
    `${config.source.file} does not match the recorded SHA-256 (${hash}). ` +
      'If the client supplied a new logo, review the crop and update brandAssets.json.',
  );
}

const metadata = await sharp(source).metadata();
if (metadata.width !== config.source.width || metadata.height !== config.source.height) {
  throw new Error(`Unexpected source size ${metadata.width}×${metadata.height}`);
}

const background = config.background;
const { crop } = config.emblem;

/** The emblem (circle, wordmark, waveforms) without the tagline, as lossless PNG. */
const emblem = await sharp(source).extract(crop).png().toBuffer();

const webp = (image) => image.webp({ quality: 82, effort: 6, smartSubsample: true });
const png = (image) => image.png({ compressionLevel: 9, adaptiveFiltering: true });

/** The emblem centred on a square of the source background, `size` pixels wide. */
const square = (size) =>
  sharp(emblem).resize(size, size, { fit: 'contain', background, kernel: 'lanczos3' });

/** ICO container holding PNG images (supported by every current browser). */
function ico(images) {
  const header = Buffer.alloc(6 + images.length * 16);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, index) => {
    const entry = 6 + index * 16;
    header.writeUInt8(size >= 256 ? 0 : size, entry); // width
    header.writeUInt8(size >= 256 ? 0 : size, entry + 1); // height
    header.writeUInt8(0, entry + 2); // palette colours
    header.writeUInt8(0, entry + 3); // reserved
    header.writeUInt16LE(1, entry + 4); // colour planes
    header.writeUInt16LE(32, entry + 6); // bits per pixel
    header.writeUInt32LE(data.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map(({ data }) => data)]);
}

/** @type {Array<{ path: string; data: Buffer }>} */
const outputs = [];

for (const width of config.emblem.widths) {
  const data = await webp(sharp(emblem).resize({ width, kernel: 'lanczos3' })).toBuffer();
  outputs.push({ path: `${config.emblem.basePath}-${width}.webp`, data });
}

{
  const og = config.openGraph;
  const scaled = await sharp(emblem)
    .resize({ width: og.emblemWidth, kernel: 'lanczos3' })
    .toBuffer();
  const data = await sharp({
    create: { width: og.width, height: og.height, channels: 3, background },
  })
    .composite([{ input: scaled, gravity: 'centre' }])
    .jpeg({ quality: 86, mozjpeg: true, chromaSubsampling: '4:4:4' })
    .toBuffer();
  outputs.push({ path: og.path, data });
}

{
  const { favicon, appleTouch } = config.icons;
  const images = [];
  for (const size of favicon.sizes) images.push({ size, data: await png(square(size)).toBuffer() });
  outputs.push({ path: favicon.path, data: ico(images) });
  outputs.push({ path: appleTouch.path, data: await png(square(appleTouch.size)).toBuffer() });
  for (const icon of config.icons.png) {
    outputs.push({ path: icon.path, data: await png(square(icon.size)).toBuffer() });
  }
}

const mismatches = [];
for (const output of outputs) {
  const file = path.join(PUBLIC_DIR, output.path);
  if (!file.startsWith(PUBLIC_DIR + path.sep)) throw new Error(`Refusing to write ${file}`);
  if (checkOnly) {
    const existing = await readFile(file).catch(() => null);
    if (!existing || !existing.equals(output.data)) mismatches.push(output.path);
    continue;
  }
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, output.data);
  console.log(
    `${output.path.padEnd(40)} ${(output.data.length / 1024).toFixed(1).padStart(7)} KiB`,
  );
}

if (checkOnly) {
  if (mismatches.length > 0) {
    console.error(
      `Out of date or missing (run npm run brand:assets):\n  ${mismatches.join('\n  ')}`,
    );
    process.exit(1);
  }
  console.log(`All ${outputs.length} brand assets are up to date (sharp ${sharp.versions.sharp}).`);
}
