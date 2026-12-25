/// <reference types="@cloudflare/workers-types" />
/** R2 media: public GET /media/*, admin uploads and deletes. */

import { isAdmin, toArrayBuffer } from './auth';
import { error, hasAllowedAdminRequestOrigin, invalidBodyResponse, json, mediaKeyFromPath, readBodyBytes, readJson } from './http';
import { detectImageType, mediaKey } from './validation';
import { type Env, MAX_UPLOAD_BYTES, MAX_UPLOAD_REQUEST_BYTES } from './config';

/** Widths the storefront asks for in srcset. Anything else is served at the original size. */
export const MEDIA_VARIANT_WIDTHS = [240, 360, 480, 720, 960, 1440] as const;
const MEDIA_CACHE_CONTROL = 'public, max-age=31536000, immutable';

type VariantFormat = 'image/avif' | 'image/webp';

function preferredVariantFormat(request: Request): VariantFormat {
  const accept = request.headers.get('accept') || '';
  return accept.includes('image/avif') ? 'image/avif' : 'image/webp';
}

/** Resize with the Images binding; any failure (binding missing, quota reached) falls back to the original. */
async function resizedVariant(env: Env, object: R2ObjectBody, width: number, format: VariantFormat): Promise<Response | null> {
  if (!env.IMAGES) return null;
  try {
    const result = await env.IMAGES.input(object.body)
      .transform({ width, fit: 'scale-down' })
      .output({ format, quality: 78 });
    return result.response({ headers: { 'cache-control': MEDIA_CACHE_CONTROL, vary: 'Accept' } });
  } catch (err) {
    console.warn('Image variant failed; serving the original.', { width, format }, err);
    return null;
  }
}

async function serveMedia(request: Request, env: Env, url: URL, ctx?: ExecutionContext): Promise<Response> {
  const key = mediaKeyFromPath(url.pathname.slice(7));
  if (!key) return error('Invalid media key.', 400);

  const requestedWidth = Number(url.searchParams.get('w'));
  const width = (MEDIA_VARIANT_WIDTHS as readonly number[]).includes(requestedWidth) ? requestedWidth : 0;
  const format = width ? preferredVariantFormat(request) : null;
  // One cache entry per key + width + format, so Accept never mixes AVIF/WebP/JPEG answers.
  const cache = typeof caches === 'undefined' ? null : (caches as unknown as { default: Cache }).default;
  const cacheKey = new Request(`${url.origin}/media/${encodeURI(key)}?w=${width}&f=${format ? format.slice(6) : 'original'}`);
  const cached = await cache?.match(cacheKey).catch(() => undefined);
  if (cached) return cached;

  const object = await env.MEDIA.get(key);
  if (!object) return error('Media not found', 404);

  let response = width && format ? await resizedVariant(env, object, width, format) : null;
  if (!response) {
    // The resize path may have consumed the body; read the original again in that case.
    const original = width ? await env.MEDIA.get(key) : object;
    if (!original) return error('Media not found', 404);
    response = new Response(original.body, {
      headers: {
        'content-type': original.httpMetadata?.contentType || 'application/octet-stream',
        'cache-control': MEDIA_CACHE_CONTROL,
        ...(width ? { vary: 'Accept' } : {}),
      },
    });
  }
  if (cache && ctx) ctx.waitUntil(cache.put(cacheKey, response.clone()).catch(() => undefined));
  return response;
}

export async function handleMedia(request: Request, env: Env, url: URL, ctx?: ExecutionContext): Promise<Response> {
  const mediaPath = url.pathname.replace(/\/+$/, '');
  if (url.pathname.startsWith('/media/') && request.method === 'GET') {
    return serveMedia(request, env, url, ctx);
  }
  if (!['GET', 'HEAD'].includes(request.method) && !hasAllowedAdminRequestOrigin(request, env, url)) {
    return error('Request origin is not allowed.', 403);
  }
  if (!(await isAdmin(request, env))) return error('Unauthorized', 401);
  if (mediaPath === '/api/media/upload' && request.method === 'POST') {
    const contentType = request.headers.get('content-type') || '';
    if (!/^multipart\/form-data\s*;/i.test(contentType)) return error('A multipart image upload is required.', 415);
    let form: FormData;
    try {
      const bytes = await readBodyBytes(request, MAX_UPLOAD_REQUEST_BYTES);
      form = await new Response(toArrayBuffer(bytes), { headers: { 'content-type': contentType } }).formData();
    } catch (err) {
      return invalidBodyResponse(err, 'Invalid multipart upload.');
    }
    const files = form.getAll('file');
    const file = files.length === 1 ? files[0] : null;
    const folder = String(form.get('folder') || 'products');
    if (!(file instanceof File)) return error('Image file is required.');
    if (!['products', 'categories', 'homepage'].includes(folder)) return error('Invalid media folder.', 422);
    if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) return error('Image must be between 1 byte and 10 MB.', 413);
    const detectedType = await detectImageType(file);
    const extension = file.name.toLowerCase().split('.').pop();
    const extensionType: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', avif: 'image/avif' };
    if (!detectedType || file.type !== detectedType || extensionType[extension || ''] !== detectedType) return error('Image MIME type and file content do not match.', 415);
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-100); const key = `${folder}/${crypto.randomUUID()}-${safeName}`;
    try {
      await env.MEDIA.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: detectedType } });
    } catch (err) {
      console.error('Media upload failed.', err);
      return error('Unable to store the image. Please try again later.', 503);
    }
    return json({ url: `/media/${key}`, key });
  }
  if (mediaPath === '/api/media' && request.method === 'DELETE') {
    let body: { key?: unknown }; try { body = await readJson(request); } catch (err) { return invalidBodyResponse(err, 'Invalid media delete request.'); }
    const key = mediaKey(body.key); if (!key) return error('Invalid media key.', 422);
    try {
      await env.MEDIA.delete(key);
    } catch (err) {
      console.error('Media deletion failed.', { key }, err);
      return error('Unable to delete the image. Please try again later.', 503);
    }
    return json({ ok: true });
  }
  return error('Not found', 404);
}
