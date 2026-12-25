/// <reference types="@cloudflare/workers-types" />
/** D1 row mapping, first-run seeding and settings reads. */

import { INITIAL_CATEGORIES, INITIAL_DELIVERY_SETTINGS, INITIAL_HOMEPAGE_CONFIG, INITIAL_PRODUCTS, INITIAL_SETTINGS } from '../src/data/initialData';
import type { Category, Product, WeightPriceOption } from '../src/types';
import { asBoolean, safeJsonParse } from './validation';
import type { Env } from './config';

export function productFromRow(row: Record<string, unknown>): Product {
  const parsedWeightData = row.weight_options_json ? safeJsonParse<unknown[] | undefined>(row.weight_options_json, undefined) : undefined;
  let weightOptions: string[] | undefined;
  let weightPrices: WeightPriceOption[] | undefined;
  if (Array.isArray(parsedWeightData) && parsedWeightData.length > 0) {
    if (typeof parsedWeightData[0] === 'object' && parsedWeightData[0] !== null && 'weight' in (parsedWeightData[0] as object)) {
      weightPrices = parsedWeightData as WeightPriceOption[];
      weightOptions = weightPrices.map((wp) => wp.weight);
    } else if (typeof parsedWeightData[0] === 'string') {
      weightOptions = parsedWeightData as string[];
    }
  }

  return {
    id: String(row.id), name: String(row.name), slug: String(row.slug), description: String(row.description || ''),
    price: Number(row.price), oldPrice: row.old_price == null ? undefined : Number(row.old_price),
    categoryId: String(row.category_id), categoryName: row.category_name ? String(row.category_name) : undefined,
    categorySlug: row.category_slug ? String(row.category_slug) : undefined,
    images: safeJsonParse<string[]>(row.images_json, []), featured: asBoolean(row.featured),
    bestseller: asBoolean(row.bestseller), available: asBoolean(row.available), displayOrder: Number(row.display_order),
    weightOptions,
    weightPrices,
    selectedWeight: row.selected_weight ? String(row.selected_weight) : undefined,
    allowCustomMessage: row.allow_custom_message == null ? undefined : asBoolean(row.allow_custom_message),
    allowFlavourSelection: row.allow_flavour_selection == null ? undefined : asBoolean(row.allow_flavour_selection),
    customMessagePlaceholder: row.custom_message_placeholder ? String(row.custom_message_placeholder) : undefined,
    ...(row.sku ? { sku: String(row.sku) } : {}),
    createdAt: String(row.created_at), updatedAt: String(row.updated_at),
  };
}

export function categoryFromRow(row: Record<string, unknown>): Category {
  return { id: String(row.id), name: String(row.name), slug: String(row.slug), description: String(row.description || ''), image: String(row.image || ''), active: asBoolean(row.active), displayOrder: Number(row.display_order) };
}

export function serializeWeightOptions(item: Product): string | null {
  if (item.weightPrices && item.weightPrices.length > 0) {
    return JSON.stringify(item.weightPrices);
  }
  return item.weightOptions ? JSON.stringify(item.weightOptions) : null;
}

/** Databases already known to hold data, so the check runs once per isolate/process, not on every request. */
const seededDatabases = new WeakSet<object>();

export async function seedIfEmpty(env: Env): Promise<void> {
  if (seededDatabases.has(env.DB)) return;
  await seedDatabase(env);
  seededDatabases.add(env.DB);
}

async function seedDatabase(env: Env): Promise<void> {
  const existing = await env.DB.prepare('SELECT id FROM products LIMIT 1').first();
  if (existing) return;
  const initialized = await env.DB.prepare('SELECT `key` FROM settings LIMIT 1').first();
  if (initialized) return;
  const now = new Date().toISOString();
  const categoryById = new Map(INITIAL_CATEGORIES.map((category) => [category.id, category]));
  const statements = [
    ...INITIAL_CATEGORIES.map((item) => env.DB.prepare('INSERT OR IGNORE INTO categories (id,name,slug,description,image,active,display_order) VALUES (?,?,?,?,?,?,?)').bind(item.id, item.name, item.slug, item.description, item.image, item.active ? 1 : 0, item.displayOrder)),
    ...INITIAL_PRODUCTS.map((item) => env.DB.prepare('INSERT OR IGNORE INTO products (id,name,slug,description,price,old_price,category_id,category_name,category_slug,images_json,featured,bestseller,available,display_order,weight_options_json,selected_weight,allow_flavour_selection,allow_custom_message,custom_message_placeholder,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(item.id, item.name, item.slug, item.description, item.price, item.oldPrice ?? null, item.categoryId, item.categoryName ?? categoryById.get(item.categoryId)?.name ?? null, item.categorySlug ?? categoryById.get(item.categoryId)?.slug ?? null, JSON.stringify(item.images), item.featured ? 1 : 0, item.bestseller ? 1 : 0, item.available ? 1 : 0, item.displayOrder, serializeWeightOptions(item), item.selectedWeight ?? null, item.allowFlavourSelection == null ? null : item.allowFlavourSelection ? 1 : 0, item.allowCustomMessage == null ? null : item.allowCustomMessage ? 1 : 0, item.customMessagePlaceholder ?? null, item.createdAt || now, item.updatedAt || now)),
    env.DB.prepare('INSERT OR IGNORE INTO settings (`key`,value_json,updated_at) VALUES (?,?,?)').bind('store', JSON.stringify(INITIAL_SETTINGS), now),
    env.DB.prepare('INSERT OR IGNORE INTO settings (`key`,value_json,updated_at) VALUES (?,?,?)').bind('delivery', JSON.stringify(INITIAL_DELIVERY_SETTINGS), now),
    env.DB.prepare('INSERT OR IGNORE INTO settings (`key`,value_json,updated_at) VALUES (?,?,?)').bind('homepage', JSON.stringify(INITIAL_HOMEPAGE_CONFIG), now),
  ];
  await env.DB.batch(statements);
}

export async function setting<T>(env: Env, key: string, fallback: T): Promise<T> {
  const row = await env.DB.prepare('SELECT value_json FROM settings WHERE `key` = ?').bind(key).first<{ value_json: string }>();
  return row ? safeJsonParse(row.value_json, fallback) : fallback;
}
