/// <reference types="@cloudflare/workers-types" />
/** Stateless, read-only MCP endpoint for public store and catalogue information. */

import { INITIAL_SETTINGS } from '../src/data/initialData';
import { getLowestPrice, getLowestWeightOption } from '../src/utils/productPricing';
import { publicAssetUrl } from './feeds';
import { json, readJson } from './http';
import { productFromRow, setting } from './store';
import { type Env, workerPublicOrigin } from './config';

const PROTOCOL_VERSIONS = new Set(['2025-06-18', '2025-03-26']);
const SERVER_INFO = { name: 'bakes-n-blooms', title: 'Bakes N Blooms public store catalogue', version: '1.0.0' };

const TOOLS = [
  {
    name: 'get_store_info',
    title: 'Get store information',
    description: 'Get the publicly listed business name, address, contact details, opening hours, and map link.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'list_products',
    title: 'List available products',
    description: 'List currently available products, optionally filtered by category slug.',
    inputSchema: {
      type: 'object',
      properties: {
        categorySlug: { type: 'string', description: 'Optional catalogue category slug, such as cakes or flowers.' },
        limit: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
      },
      additionalProperties: false,
    },
  },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function rpc(id: string | number | null, result: unknown, origin: string): Response {
  return json({ jsonrpc: '2.0', id, result }, 200, { ...corsHeaders(origin), 'cache-control': 'no-store' });
}

function rpcError(id: string | number | null, code: number, message: string, origin: string): Response {
  return json({ jsonrpc: '2.0', id, error: { code, message } }, 200, { ...corsHeaders(origin), 'cache-control': 'no-store' });
}

function corsHeaders(origin: string): HeadersInit {
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'POST, GET, OPTIONS',
    'access-control-allow-headers': 'Content-Type, Accept, MCP-Protocol-Version',
    'access-control-max-age': '86400',
    vary: 'Origin',
  };
}

export function mcpServerCardResponse(request: Request, env: Env): Response {
  const headers = {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'public, max-age=3600',
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET, HEAD, OPTIONS',
    'access-control-allow-headers': 'Content-Type, Accept',
  };
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (!['GET', 'HEAD'].includes(request.method)) {
    return new Response(null, { status: 405, headers: { ...headers, allow: 'GET, HEAD, OPTIONS' } });
  }
  const origin = workerPublicOrigin(env);
  const card = {
    $schema: 'https://static.modelcontextprotocol.io/schemas/mcp-server-card/v1.json',
    version: '1.0',
    protocolVersion: '2025-06-18',
    serverInfo: SERVER_INFO,
    description: 'Read-only access to Bakes N Blooms public store information and available products.',
    documentationUrl: `${origin}/llms.txt`,
    transport: { type: 'streamable-http', endpoint: `${origin}/api/mcp` },
    capabilities: { tools: {} },
    authentication: { required: false, schemes: [] },
    tools: TOOLS.map(({ name, title, description, inputSchema }) => ({ name, title, description, inputSchema })),
  };
  return new Response(request.method === 'HEAD' ? null : JSON.stringify(card), { headers });
}

export async function handleMcpRequest(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const headers = corsHeaders(url.origin);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method === 'GET') {
    return new Response(null, { status: 405, headers: { ...headers, allow: 'POST, OPTIONS' } });
  }
  if (request.method !== 'POST') {
    return new Response(null, { status: 405, headers: { ...headers, allow: 'POST, OPTIONS' } });
  }
  const origin = request.headers.get('origin');
  if (origin && origin !== url.origin) {
    return json({ error: 'Request origin is not allowed.' }, 403, { ...headers, 'cache-control': 'no-store' });
  }
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') || '')) {
    return json({ error: 'Content-Type must be application/json.' }, 415, { ...headers, 'cache-control': 'no-store' });
  }
  const accept = request.headers.get('accept') || '';
  if (!/application\/json/i.test(accept) || !/text\/event-stream/i.test(accept)) {
    return json({ error: 'Accept must include application/json and text/event-stream.' }, 406, { ...headers, 'cache-control': 'no-store' });
  }

  const protocolVersion = request.headers.get('mcp-protocol-version');
  if (protocolVersion && !PROTOCOL_VERSIONS.has(protocolVersion)) {
    return json({ error: 'Unsupported MCP-Protocol-Version.' }, 400, { ...headers, 'cache-control': 'no-store' });
  }

  let message: Record<string, unknown>;
  try {
    message = await readJson<Record<string, unknown>>(request);
  } catch {
    return json({ error: 'Invalid JSON-RPC request.' }, 400, { ...headers, 'cache-control': 'no-store' });
  }
  if (message.jsonrpc !== '2.0' || typeof message.method !== 'string') {
    return rpcError(typeof message.id === 'string' || typeof message.id === 'number' || message.id === null ? message.id : null, -32600, 'Invalid Request.', url.origin);
  }
  const hasId = Object.prototype.hasOwnProperty.call(message, 'id');
  const id = typeof message.id === 'string' || typeof message.id === 'number' || message.id === null
    ? message.id
    : null;
  const params = isRecord(message.params) ? message.params : {};
  if (!hasId) {
    return new Response(null, { status: 202, headers: { ...headers, 'cache-control': 'no-store' } });
  }

  if (message.method === 'initialize') {
    const requestedVersion = params.protocolVersion;
    if (typeof requestedVersion !== 'string') return rpcError(id, -32602, 'Invalid initialize parameters.', url.origin);
    return rpc(id, {
      protocolVersion: PROTOCOL_VERSIONS.has(requestedVersion) ? requestedVersion : '2025-06-18',
      capabilities: { tools: { listChanged: false } },
      serverInfo: SERVER_INFO,
      instructions: 'This server provides public, read-only store and catalogue information. It cannot place orders or modify data.',
    }, url.origin);
  }
  if (message.method === 'ping') return rpc(id, {}, url.origin);
  if (message.method === 'tools/list') return rpc(id, { tools: TOOLS }, url.origin);
  if (message.method !== 'tools/call') return rpcError(id, -32601, 'Method not found.', url.origin);

  const toolName = params.name;
  const args = isRecord(params.arguments) ? params.arguments : {};
  if (toolName === 'get_store_info') {
    if (Object.keys(args).length > 0) return rpcError(id, -32602, 'get_store_info does not accept arguments.', url.origin);
    const store = await setting(env, 'store', INITIAL_SETTINGS);
    return rpc(id, {
      content: [{ type: 'text', text: JSON.stringify({
        businessName: store.businessName,
        address: store.address,
        phone: store.phone,
        whatsappNumber: store.whatsappNumber,
        email: store.email,
        openingHours: store.openingHours,
        mapsUrl: store.mapsUrl,
      }) }],
      isError: false,
    }, url.origin);
  }
  if (toolName === 'list_products') {
    const categorySlug = args.categorySlug;
    const limit = args.limit === undefined ? 20 : args.limit;
    if (
      (categorySlug !== undefined && (typeof categorySlug !== 'string' || categorySlug.length > 100))
      || !Number.isSafeInteger(limit)
      || Number(limit) < 1
      || Number(limit) > 100
      || Object.keys(args).some((key) => !['categorySlug', 'limit'].includes(key))
    ) {
      return rpcError(id, -32602, 'Invalid list_products arguments.', url.origin);
    }
    const query = typeof categorySlug === 'string'
      ? 'SELECT * FROM products WHERE available = 1 AND category_slug = ? ORDER BY display_order ASC, name ASC LIMIT ?'
      : 'SELECT * FROM products WHERE available = 1 ORDER BY display_order ASC, name ASC LIMIT ?';
    const statement = env.DB.prepare(query);
    const rows = await (typeof categorySlug === 'string'
      ? statement.bind(categorySlug, Number(limit)).all<Record<string, unknown>>()
      : statement.bind(Number(limit)).all<Record<string, unknown>>());
    const publicOrigin = workerPublicOrigin(env);
    const products = rows.results.map((row) => {
      const product = productFromRow(row);
      const price = getLowestPrice(product);
      const weight = getLowestWeightOption(product);
      return {
        name: product.name,
        slug: product.slug,
        description: product.description,
        price: price.price,
        ...(weight ? { weight } : {}),
        ...(price.oldPrice !== undefined ? { oldPrice: price.oldPrice } : {}),
        ...(product.categoryName ? { categoryName: product.categoryName } : {}),
        ...(product.categorySlug ? { categorySlug: product.categorySlug } : {}),
        url: `${publicOrigin}/product/${encodeURIComponent(product.slug)}`,
        images: product.images.map((image) => publicAssetUrl(image, publicOrigin)),
      };
    });
    return rpc(id, { content: [{ type: 'text', text: JSON.stringify(products) }], isError: false }, url.origin);
  }
  return rpcError(id, -32602, 'Unknown tool.', url.origin);
}
