/// <reference types="@cloudflare/workers-types" />
/** Checkout records: public POST /api/orders and admin order listing/status updates. */

import { getWeightPrice } from '../src/utils/productPricing';
import { MAX_LINE_QUANTITY, MAX_ORDER_LINES, ORDER_STATUSES, type OrderStatus, orderReference } from '../src/utils/orders';
import type { Env, JsonObject } from './config';
import { ADMIN_PAGE_SIZE, adminPageOffset, error, invalidBodyResponse, json, readJson } from './http';
import { productFromRow } from './store';
import { isRecord } from './validation';
import { UUID_PATTERN } from './config';

export interface StoredOrderLine {
  productId: string;
  name: string;
  weight: string | null;
  flavour: string | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

interface RequestedLine {
  productId: string;
  quantity: number;
  weight: string | null;
  flavour: string | null;
}

const PINCODE_PATTERN = /^[1-9]\d{5}$/;

function optionalText(value: unknown, max: number): string | null | undefined {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= max ? trimmed : trimmed.length === 0 ? null : undefined;
}

function parseLines(value: unknown): RequestedLine[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_ORDER_LINES) return null;
  const lines: RequestedLine[] = [];
  for (const item of value) {
    if (!isRecord(item)) return null;
    const { productId, quantity } = item;
    const weight = optionalText(item.weight, 40);
    const flavour = optionalText(item.flavour, 60);
    if (
      typeof productId !== 'string' || productId.length === 0 || productId.length > 120
      || typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_LINE_QUANTITY
      || weight === undefined || flavour === undefined
    ) return null;
    lines.push({ productId, quantity, weight, flavour });
  }
  return lines;
}

/** Rounds to paise so floating-point sums of rupee prices stay exact enough for display and comparison. */
function money(value: number): number {
  return Math.round(value * 100) / 100;
}

export async function handleCreateOrder(request: Request, env: Env): Promise<Response> {
  let body: JsonObject;
  try { body = await readJson<JsonObject>(request); } catch (err) { return invalidBodyResponse(err, 'Invalid order payload.'); }

  const orderKey = typeof body.orderKey === 'string' && UUID_PATTERN.test(body.orderKey) ? body.orderKey.toLowerCase() : null;
  const lines = parseLines(body.items);
  const pincode = body.pincode === undefined || body.pincode === null || body.pincode === ''
    ? null
    : typeof body.pincode === 'string' && PINCODE_PATTERN.test(body.pincode.trim()) ? body.pincode.trim() : undefined;
  if (!orderKey || !lines || pincode === undefined) {
    return error('Invalid order. Check the items and quantities.', 422);
  }

  // Prices always come from the catalogue, never from the browser.
  const ids = [...new Set(lines.map((line) => line.productId))];
  let rows: Record<string, unknown>[];
  try {
    const result = await env.DB.prepare(
      `SELECT * FROM products WHERE id IN (${ids.map(() => '?').join(',')})`
    ).bind(...ids).all<Record<string, unknown>>();
    rows = result.results ?? [];
  } catch (err) {
    console.error('order_product_lookup_failed', err instanceof Error ? err.message : 'unknown error');
    return error('Unable to record the order right now.', 503);
  }
  const products = new Map(rows.map((row) => {
    const product = productFromRow(row);
    return [product.id, product];
  }));

  const storedLines: StoredOrderLine[] = [];
  for (const line of lines) {
    const product = products.get(line.productId);
    if (!product || !product.available) return error('An item in this order is no longer available.', 422);
    if (line.weight && product.weightOptions?.length && !product.weightOptions.some((option) => option.toLowerCase() === line.weight!.toLowerCase())) {
      return error(`"${line.weight}" is not a size offered for ${product.name}.`, 422);
    }
    const unitPrice = money(getWeightPrice(product, line.weight ?? undefined).price);
    storedLines.push({
      productId: product.id,
      name: product.name,
      weight: line.weight,
      flavour: product.allowFlavourSelection ? line.flavour : null,
      quantity: line.quantity,
      unitPrice,
      lineTotal: money(unitPrice * line.quantity),
    });
  }

  const itemsJson = JSON.stringify(storedLines);
  const itemCount = storedLines.reduce((sum, line) => sum + line.quantity, 0);
  const subtotal = money(storedLines.reduce((sum, line) => sum + line.lineTotal, 0));
  const reference = orderReference(orderKey);
  const now = new Date().toISOString();

  try {
    await env.DB.prepare(
      `INSERT INTO orders (id, reference, items_json, item_count, subtotal, delivery_pincode, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'whatsapp_started', ?, ?)
       ON CONFLICT(id) DO NOTHING`
    ).bind(orderKey, reference, itemsJson, itemCount, subtotal, pincode, now, now).run();
    const stored = await env.DB.prepare('SELECT items_json, delivery_pincode FROM orders WHERE id = ?')
      .bind(orderKey)
      .first<{ items_json: string; delivery_pincode: string | null }>();
    if (!stored) throw new Error('D1 did not return the stored order.');
    if (stored.items_json !== itemsJson || stored.delivery_pincode !== pincode) {
      return error('This order key was already used for a different order.', 409);
    }
  } catch (err) {
    console.error('order_insert_failed', err instanceof Error ? err.message : 'unknown error');
    return error('Unable to record the order right now.', 503);
  }

  return json({ reference, subtotal, itemCount }, 201);
}

export interface AdminOrder {
  id: string;
  reference: string;
  items: StoredOrderLine[];
  itemCount: number;
  subtotal: number;
  deliveryPincode: string | null;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
}

function orderFromRow(row: Record<string, unknown>): AdminOrder {
  let items: StoredOrderLine[] = [];
  try {
    const parsed: unknown = JSON.parse(String(row.items_json ?? '[]'));
    if (Array.isArray(parsed)) items = parsed as StoredOrderLine[];
  } catch { /* keep empty list for a corrupt row */ }
  return {
    id: String(row.id),
    reference: String(row.reference),
    items,
    itemCount: Number(row.item_count) || 0,
    subtotal: Number(row.subtotal) || 0,
    deliveryPincode: row.delivery_pincode ? String(row.delivery_pincode) : null,
    status: (ORDER_STATUSES as readonly string[]).includes(String(row.status)) ? row.status as OrderStatus : 'whatsapp_started',
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

/** Admin-only routes. Returns null when the path is not an order route. Caller has already verified the session. */
export async function handleAdminOrders(
  path: string,
  method: string,
  url: URL,
  body: JsonObject | null,
  env: Env,
): Promise<Response | null> {
  if (path === 'admin/orders' && method === 'GET') {
    const status = url.searchParams.get('status');
    if (status && !(ORDER_STATUSES as readonly string[]).includes(status)) return error('Unknown order status.', 400);
    const offset = adminPageOffset(url);
    const statement = status
      ? env.DB.prepare('SELECT * FROM orders WHERE status = ? ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?').bind(status, ADMIN_PAGE_SIZE, offset)
      : env.DB.prepare('SELECT * FROM orders ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?').bind(ADMIN_PAGE_SIZE, offset);
    const { results } = await statement.all<Record<string, unknown>>();
    return json((results ?? []).map(orderFromRow));
  }

  if (path === 'admin/orders/status' && method === 'PUT') {
    const id = body && typeof body.id === 'string' && UUID_PATTERN.test(body.id) ? body.id.toLowerCase() : null;
    const status = body && typeof body.status === 'string' && (ORDER_STATUSES as readonly string[]).includes(body.status)
      ? body.status as OrderStatus
      : null;
    if (!id || !status) return error('A valid order id and status are required.', 422);
    const now = new Date().toISOString();
    const result = await env.DB.prepare('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?').bind(status, now, id).run();
    if (!result.meta?.changes) return error('Order not found.', 404);
    const row = await env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<Record<string, unknown>>();
    return json(row ? orderFromRow(row) : { id, status });
  }

  return null;
}
