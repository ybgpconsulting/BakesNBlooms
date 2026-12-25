/** Brotli/gzip for text responses. */

import { promisify } from 'node:util';
import { brotliCompress, constants, gzip } from 'node:zlib';

export type Encoding = 'br' | 'gzip';

const brotli = promisify(brotliCompress);
const gzipAsync = promisify(gzip);
const MIN_BYTES = 1024;

export function preferredEncoding(acceptEncoding: string | undefined): Encoding | null {
  const accepted = new Set((acceptEncoding ?? '').split(',').flatMap((part) => {
    const [name, ...params] = part.trim().toLowerCase().split(';');
    return params.some((param) => /^\s*q=0(\.0*)?\s*$/.test(param)) ? [] : [name.trim()];
  }));
  if (accepted.has('br')) return 'br';
  return accepted.has('gzip') ? 'gzip' : null;
}

export function isCompressible(contentType: string, bytes: number): boolean {
  return bytes >= MIN_BYTES && /^(text\/|application\/(json|xml|manifest\+json|javascript)|image\/(svg\+xml|x-icon))/.test(contentType);
}

/** Static files are compressed once, so they get a higher level than per-request HTML and JSON. */
export function compress(body: Buffer, encoding: Encoding, kind: 'static' | 'dynamic'): Promise<Buffer> {
  if (encoding === 'gzip') return gzipAsync(body, { level: kind === 'static' ? 9 : 6 });
  return brotli(body, {
    params: {
      [constants.BROTLI_PARAM_QUALITY]: kind === 'static' ? 10 : 5,
      [constants.BROTLI_PARAM_SIZE_HINT]: body.length,
    },
  });
}
