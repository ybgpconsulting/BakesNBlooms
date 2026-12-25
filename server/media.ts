/// <reference types="@cloudflare/workers-types" />
/** Product photos on disk: storage for admin uploads, plus GET /media/* with resized WebP copies. */

import { createReadStream } from 'node:fs';
import { mkdir, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { MEDIA_VARIANT_WIDTHS } from '../worker/media';
import { mediaKeyFromPath } from '../worker/http';

const CONTENT_TYPES: Record<string, string> = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif',
};
const CACHE_CONTROL = 'public, max-age=31536000, immutable';
/** Resizing is CPU work; two at a time keeps pages responsive on a small hosting plan. */
const MAX_PARALLEL_RESIZES = 2;

type SharpModule = typeof import('sharp');

export class MediaStore {
  private readonly originals: string;
  private readonly variants: string;
  private readonly inFlight = new Map<string, Promise<string | null>>();
  private readonly waiting: Array<() => void> = [];
  private running = 0;
  private sharp: Promise<SharpModule['default'] | null> | null = null;

  constructor(dataDir: string) {
    this.originals = path.join(dataDir, 'media');
    this.variants = path.join(dataDir, 'media-cache');
  }

  /** Keys are validated by worker/validation.ts; this is a second guard against leaving the media folder. */
  private resolve(root: string, key: string): string {
    const file = path.resolve(root, key);
    if (!file.startsWith(root + path.sep)) throw new Error('Invalid media key.');
    return file;
  }

  /** The R2 methods the backend calls for uploads and deletes. */
  async put(key: string, data: ArrayBuffer | Uint8Array): Promise<void> {
    await this.writeAtomic(this.resolve(this.originals, key), Buffer.from(data as ArrayBuffer));
  }

  async delete(key: string): Promise<void> {
    await rm(this.resolve(this.originals, key), { force: true });
    await Promise.all(MEDIA_VARIANT_WIDTHS.map((width) => rm(this.resolve(this.variants, `${key}.${width}.webp`), { force: true })));
  }

  private async writeAtomic(file: string, data: Buffer): Promise<void> {
    await mkdir(path.dirname(file), { recursive: true });
    const partial = `${file}.${process.pid}-${Math.random().toString(36).slice(2)}.tmp`;
    try {
      await writeFile(partial, data);
      await rename(partial, file);
    } catch (err) {
      await rm(partial, { force: true });
      throw err;
    }
  }

  private loadSharp(): Promise<SharpModule['default'] | null> {
    this.sharp ??= import('sharp').then(
      (module) => {
        module.default.concurrency(1);
        return module.default;
      },
      (err: unknown) => {
        console.warn('Photo resizing is off because the "sharp" package could not be loaded; originals are served instead.', err instanceof Error ? err.message : err);
        return null;
      },
    );
    return this.sharp;
  }

  private async withResizeSlot<T>(work: () => Promise<T>): Promise<T> {
    if (this.running >= MAX_PARALLEL_RESIZES) await new Promise<void>((resolve) => this.waiting.push(resolve));
    else this.running += 1;
    try {
      return await work();
    } finally {
      const next = this.waiting.shift();
      if (next) next();
      else this.running -= 1;
    }
  }

  /** Path of the resized copy, made on first request and kept on disk. Null means "serve the original". */
  private variant(key: string, width: number): Promise<string | null> {
    const name = `${key}.${width}.webp`;
    const pending = this.inFlight.get(name);
    if (pending) return pending;
    const work = (async () => {
      const file = this.resolve(this.variants, name);
      if (await stat(file).catch(() => null)) return file;
      const sharp = await this.loadSharp();
      if (!sharp) return null;
      try {
        const data = await this.withResizeSlot(() => sharp(this.resolve(this.originals, key))
          .rotate()
          .resize({ width, withoutEnlargement: true })
          .webp({ quality: 78, effort: 4 })
          .toBuffer());
        await this.writeAtomic(file, data);
        return file;
      } catch (err) {
        console.warn('Photo resize failed; serving the original.', { key, width }, err instanceof Error ? err.message : err);
        return null;
      }
    })().finally(() => this.inFlight.delete(name));
    this.inFlight.set(name, work);
    return work;
  }

  async serve(req: IncomingMessage, res: ServerResponse, url: URL, baseHeaders: Record<string, string>): Promise<void> {
    const key = mediaKeyFromPath(url.pathname.slice('/media/'.length));
    const original = key ? this.resolve(this.originals, key) : null;
    const originalInfo = original ? await stat(original).catch(() => null) : null;
    if (!key || !original || !originalInfo?.isFile()) {
      const body = JSON.stringify({ error: key ? 'Media not found' : 'Invalid media key.' });
      res.writeHead(key ? 404 : 400, { ...baseHeaders, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      res.end(req.method === 'HEAD' ? undefined : body);
      return;
    }

    const requestedWidth = Number(url.searchParams.get('w'));
    const width = (MEDIA_VARIANT_WIDTHS as readonly number[]).includes(requestedWidth) ? requestedWidth : 0;
    const resized = width ? await this.variant(key, width) : null;
    const file = resized ?? original;
    const info = resized ? await stat(resized).catch(() => originalInfo) : originalInfo;
    // Names contain a random id and never change content, so the size is enough for a validator.
    const etag = `"${info.size.toString(16)}-${resized ? width : 0}"`;
    const headers: Record<string, string> = {
      ...baseHeaders,
      'cache-control': CACHE_CONTROL,
      etag,
      'content-type': resized ? 'image/webp' : CONTENT_TYPES[path.extname(key).toLowerCase()] ?? 'application/octet-stream',
    };
    if (req.headers['if-none-match'] === etag) {
      res.writeHead(304, headers);
      res.end();
      return;
    }
    headers['content-length'] = String(info.size);
    if (req.method === 'HEAD') {
      res.writeHead(200, headers);
      res.end();
      return;
    }
    const stream = createReadStream(file);
    await new Promise<void>((resolve, reject) => stream.once('open', () => resolve()).once('error', reject));
    res.writeHead(200, headers);
    await pipeline(stream, res).catch((err: NodeJS.ErrnoException) => {
      if (err.code !== 'ERR_STREAM_PREMATURE_CLOSE') throw err;
    });
  }

  async countOriginals(): Promise<number> {
    const entries = await readdir(this.originals, { recursive: true, withFileTypes: true }).catch(() => []);
    return entries.filter((entry) => entry.isFile()).length;
  }
}
