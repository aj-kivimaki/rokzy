// @vitest-environment node
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

/**
 * The deployable logo assets in public/ are generated from brand/source/ by
 * scripts/generate-brand-assets.mjs and committed. These tests check they exist, have the
 * configured dimensions and stay small, and that a fresh run reproduces them exactly.
 */

const ROOT = path.resolve(import.meta.dirname, '..');
const publicFile = (urlPath: string) => path.join(ROOT, 'public', urlPath);

interface BrandAssets {
  source: { file: string; sha256: string; width: number; height: number };
  emblem: { crop: { width: number; height: number }; basePath: string; widths: number[] };
  openGraph: { path: string; width: number; height: number };
  icons: {
    favicon: { path: string; sizes: number[] };
    appleTouch: { path: string; size: number };
    png: { path: string; size: number }[];
  };
}

const config = JSON.parse(
  await readFile(path.join(ROOT, 'src/brand/brandAssets.json'), 'utf8'),
) as BrandAssets;

const KiB = 1024;

async function inspect(urlPath: string) {
  const data = await readFile(publicFile(urlPath));
  const { format, width, height } = await sharp(data).metadata();
  return { format, width, height, bytes: data.length };
}

describe('brand source', () => {
  it('is the unmodified original supplied by the client', async () => {
    const source = await readFile(path.join(ROOT, config.source.file));
    expect(createHash('sha256').update(source).digest('hex')).toBe(config.source.sha256);
  });
});

describe('generated brand assets', () => {
  it('provides every emblem width, keeping the aspect ratio', async () => {
    const ratio = config.emblem.crop.width / config.emblem.crop.height;
    for (const width of config.emblem.widths) {
      const image = await inspect(`${config.emblem.basePath}-${width}.webp`);
      expect(image).toMatchObject({ format: 'webp', width });
      expect(image.height).toBeCloseTo(width / ratio, -1);
      expect(image.bytes).toBeLessThan(25 * KiB);
    }
  });

  it('provides a 1200×630 Open Graph image', async () => {
    const image = await inspect(config.openGraph.path);
    expect(image).toMatchObject({ format: 'jpeg', width: 1200, height: 630 });
    expect(image.bytes).toBeLessThan(100 * KiB);
  });

  it('provides square PNG icons', async () => {
    for (const { path: urlPath, size } of [config.icons.appleTouch, ...config.icons.png]) {
      const image = await inspect(urlPath);
      expect(image, urlPath).toMatchObject({ format: 'png', width: size, height: size });
      expect(image.bytes, urlPath).toBeLessThan(40 * KiB);
    }
  });

  it('provides a favicon.ico with 16, 32 and 48 px PNG images', async () => {
    const ico = await readFile(publicFile(config.icons.favicon.path));
    expect(ico.readUInt16LE(2)).toBe(1); // icon type
    const count = ico.readUInt16LE(4);
    const sizes: number[] = [];
    for (let index = 0; index < count; index += 1) {
      const entry = 6 + index * 16;
      const offset = ico.readUInt32LE(entry + 12);
      const image = ico.subarray(offset, offset + ico.readUInt32LE(entry + 8));
      const { format, width, height } = await sharp(image).metadata();
      expect({ format, width: ico.readUInt8(entry), height }).toEqual({
        format: 'png',
        width,
        height: width,
      });
      sizes.push(width);
    }
    expect(sizes).toEqual(config.icons.favicon.sizes);
    expect(ico.length).toBeLessThan(10 * KiB);
  });

  it('are reproducible from the source (npm run brand:assets -- --check)', async () => {
    const { stdout } = await promisify(execFile)(process.execPath, [
      path.join(ROOT, 'scripts/generate-brand-assets.mjs'),
      '--check',
    ]);
    expect(stdout).toContain('up to date');
  }, 30_000);
});
