/// <reference types="@cloudflare/workers-types" />
/** Admin menu import: bulk create/update of categories and products from a parsed CSV/JSON menu, plus import history. */

import type { Category, Product } from '../../src/types';
import { serializeWeightOptions, setting } from '../store';
import { error, json } from '../http';
import { safeJsonParse, validateCategory, validateProduct } from '../validation';
import { type Env, type JsonObject } from '../config';
import type { AdminRouteContext } from './context';
import { canSubmitIndexNow, indexNowPageUrl, saveSetting, scheduleIndexNowSubmission } from './catalog';

export async function readExistingSlugs(
  env: Env,
  table: 'categories' | 'products',
  ids: string[]
): Promise<Map<string, { slug: string; active?: number }>> {
  const existing = new Map<string, { slug: string; active?: number }>();
  const uniqueIds = [...new Set(ids)];
  for (let offset = 0; offset < uniqueIds.length; offset += 50) {
    const chunk = uniqueIds.slice(offset, offset + 50);
    const activeColumn = table === 'categories' ? ', active' : '';
    const placeholders = chunk.map(() => '?').join(',');
    const rows = await env.DB.prepare(
      `SELECT id, slug${activeColumn} FROM ${table} WHERE id IN (${placeholders})`
    ).bind(...chunk).all<{ id: string; slug: string; active?: number }>();
    for (const row of rows.results) {
      existing.set(String(row.id), {
        slug: String(row.slug),
        ...(row.active === undefined ? {} : { active: Number(row.active) }),
      });
    }
  }
  return existing;
}

/**
 * Finds clashes that would otherwise make the import overwrite or delete rows it does not own:
 * two items in the file sharing a slug or id, a slug already used by a different saved row, and
 * a "create" item whose id already exists. Returns readable messages; empty means safe to write.
 */
export async function findImportConflicts(
  env: Env,
  table: 'categories' | 'products',
  items: { id: string; slug: string; name: string }[],
  createIds: string[] = []
): Promise<string[]> {
  const label = table === 'categories' ? 'Category' : 'Product';
  const conflicts: string[] = [];
  const bySlug = new Map<string, { id: string; name: string }>();
  const ids = new Set<string>();
  for (const item of items) {
    if (ids.has(item.id)) conflicts.push(`${label} "${item.name}" appears more than once in this import (id ${item.id}).`);
    ids.add(item.id);
    const other = bySlug.get(item.slug);
    if (other && other.id !== item.id) {
      conflicts.push(`${label}s "${other.name}" and "${item.name}" would both use the URL slug "${item.slug}".`);
    } else {
      bySlug.set(item.slug, { id: item.id, name: item.name });
    }
  }

  const slugs = [...bySlug.keys()];
  for (let offset = 0; offset < slugs.length; offset += 50) {
    const chunk = slugs.slice(offset, offset + 50);
    const rows = await env.DB.prepare(
      `SELECT id, slug, name FROM ${table} WHERE slug IN (${chunk.map(() => '?').join(',')})`
    ).bind(...chunk).all<{ id: string; slug: string; name: string }>();
    for (const row of rows.results) {
      const incoming = bySlug.get(String(row.slug));
      if (incoming && incoming.id !== String(row.id)) {
        conflicts.push(`${label} "${incoming.name}" would take the URL slug "${row.slug}" from existing ${label.toLowerCase()} "${row.name}".`);
      }
    }
  }

  if (createIds.length > 0) {
    const existing = await readExistingSlugs(env, table, createIds);
    for (const [id] of existing) {
      const item = items.find((candidate) => candidate.id === id);
      conflicts.push(`New ${label.toLowerCase()} "${item?.name ?? id}" has id ${id}, which an existing ${label.toLowerCase()} already uses.`);
    }
  }
  return conflicts;
}

/** Returns null when the path is not a menu-import route. */
export async function handleMenuImportAdmin(route: AdminRouteContext): Promise<Response | null> {
  const { env, url, path, method, body, now, ctx } = route;
  if (path === 'admin/menu-import/history' && method === 'GET') {
    try {
      const rows = await env.DB.prepare(
        'SELECT id, imported_at, file_name, file_format, total_items, created_count, updated_count, skipped_count, categories_created_count, errors_json FROM menu_import_history ORDER BY imported_at DESC LIMIT 50'
      ).all();
      if (rows && rows.results && rows.results.length > 0) {
        return json(
          rows.results.map((r) => ({
            id: String(r.id),
            importedAt: String(r.imported_at),
            fileName: r.file_name ? String(r.file_name) : undefined,
            fileFormat: String(r.file_format),
            totalItems: Number(r.total_items),
            createdCount: Number(r.created_count),
            updatedCount: Number(r.updated_count),
            skippedCount: Number(r.skipped_count),
            categoriesCreatedCount: Number(r.categories_created_count),
            errors: safeJsonParse<string[]>(r.errors_json, []),
          }))
        );
      }
    } catch {
      // Fallback to settings if table not available or empty
    }
    const history = await setting<Record<string, unknown>[]>(env, 'menu_import_history', []);
    return json(history);
  }

  if (path === 'admin/menu-import' && method === 'POST' && body) {
    const fileName = typeof body.fileName === 'string' ? body.fileName.slice(0, 200) : 'menu_import';
    const fileFormat = body.fileFormat === 'csv' || body.fileFormat === 'json' ? body.fileFormat : 'csv';
    const rawCategories = Array.isArray(body.categoriesToCreate) ? body.categoriesToCreate : [];
    const rawProductsToCreate = Array.isArray(body.productsToCreate) ? body.productsToCreate : [];
    const rawProductsToUpdate = Array.isArray(body.productsToUpdate) ? body.productsToUpdate : [];
    const skippedCount = typeof body.skippedCount === 'number' && Number.isFinite(body.skippedCount) ? body.skippedCount : 0;

    // Pre-validate all items before executing any SQL statements
    const validationErrors: string[] = [];

    const validatedCategories: Category[] = [];
    for (let i = 0; i < rawCategories.length; i++) {
      const valid = validateCategory(rawCategories[i]);
      if (!valid) {
        validationErrors.push(`Category at index ${i} failed validation`);
      } else {
        validatedCategories.push(valid);
      }
    }

    const validatedProductsToCreate: Product[] = [];
    for (let i = 0; i < rawProductsToCreate.length; i++) {
      const valid = validateProduct(rawProductsToCreate[i]);
      if (!valid) {
        const name = (rawProductsToCreate[i] as JsonObject)?.name || `item #${i}`;
        validationErrors.push(`Product to create at index ${i} ("${name}") failed validation`);
      } else {
        validatedProductsToCreate.push(valid);
      }
    }

    const validatedProductsToUpdate: Product[] = [];
    for (let i = 0; i < rawProductsToUpdate.length; i++) {
      const valid = validateProduct(rawProductsToUpdate[i]);
      if (!valid) {
        const name = (rawProductsToUpdate[i] as JsonObject)?.name || `item #${i}`;
        validationErrors.push(`Product to update at index ${i} ("${name}") failed validation`);
      } else {
        validatedProductsToUpdate.push(valid);
      }
    }

    // Fail early: if any item across any chunk is invalid, reject the import before any D1 writes occur
    if (validationErrors.length > 0) {
      return error(
        `Import validation failed (${validationErrors.length} errors): ${validationErrors.slice(0, 5).join('; ')}`,
        422
      );
    }

    // Refuse clashes up front: a duplicate slug or id would otherwise overwrite or delete saved rows.
    const conflicts = [
      ...await findImportConflicts(env, 'categories', validatedCategories),
      ...await findImportConflicts(
        env,
        'products',
        [...validatedProductsToCreate, ...validatedProductsToUpdate],
        validatedProductsToCreate.map((product) => product.id)
      ),
    ];
    if (conflicts.length > 0) {
      return error(
        `Import stopped before any changes were made (${conflicts.length} conflict${conflicts.length === 1 ? '' : 's'}): ${conflicts.slice(0, 5).join(' ')}`,
        409
      );
    }

    const previousCategories = new Map<string, { slug: string; active?: number }>();
    const previousProducts = new Map<string, { slug: string; active?: number }>();
    if (canSubmitIndexNow(env, url)) {
      try {
        const existing = await readExistingSlugs(
          env,
          'categories',
          validatedCategories.map((category) => category.id)
        );
        for (const [id, value] of existing) previousCategories.set(id, value);
      } catch {
        console.error(JSON.stringify({ event: 'indexnow_previous_url_lookup_failed', entity: 'category' }));
      }
      try {
        const existing = await readExistingSlugs(
          env,
          'products',
          [...validatedProductsToCreate, ...validatedProductsToUpdate].map((product) => product.id)
        );
        for (const [id, value] of existing) previousProducts.set(id, value);
      } catch {
        console.error(JSON.stringify({ event: 'indexnow_previous_url_lookup_failed', entity: 'product' }));
      }
    }

    const statements: D1PreparedStatement[] = [];
    const indexNowUrlsByStatement: string[][] = [];

    for (const cat of validatedCategories) {
      statements.push(
        env.DB.prepare(
          `INSERT INTO categories (id,name,slug,description,image,active,display_order) VALUES (?,?,?,?,?,?,?)
           ON CONFLICT(id) DO UPDATE SET name=excluded.name, slug=excluded.slug, description=excluded.description,
             image=excluded.image, active=excluded.active, display_order=excluded.display_order`
        ).bind(cat.id, cat.name, cat.slug, cat.description, cat.image, cat.active ? 1 : 0, cat.displayOrder)
      );
      const previous = previousCategories.get(cat.id);
      indexNowUrlsByStatement.push([
        ...(previous?.active ? [indexNowPageUrl(`/category/${encodeURIComponent(previous.slug)}`)] : []),
        ...(cat.active ? [indexNowPageUrl(`/category/${encodeURIComponent(cat.slug)}`)] : []),
      ]);
    }

    for (const item of [...validatedProductsToCreate, ...validatedProductsToUpdate]) {
      statements.push(
        env.DB.prepare(
          `INSERT INTO products (id,name,slug,description,price,old_price,category_id,category_name,category_slug,images_json,featured,bestseller,available,display_order,weight_options_json,selected_weight,allow_flavour_selection,allow_custom_message,custom_message_placeholder,created_at,updated_at,sku)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
           ON CONFLICT(id) DO UPDATE SET name=excluded.name, slug=excluded.slug, description=excluded.description,
             price=excluded.price, old_price=excluded.old_price, category_id=excluded.category_id,
             category_name=excluded.category_name, category_slug=excluded.category_slug, images_json=excluded.images_json,
             featured=excluded.featured, bestseller=excluded.bestseller, available=excluded.available,
             display_order=excluded.display_order, weight_options_json=excluded.weight_options_json,
             selected_weight=excluded.selected_weight, allow_flavour_selection=excluded.allow_flavour_selection,
             allow_custom_message=excluded.allow_custom_message, custom_message_placeholder=excluded.custom_message_placeholder,
             updated_at=excluded.updated_at, sku=COALESCE(excluded.sku, products.sku)`
        ).bind(
          item.id,
          item.name,
          item.slug,
          item.description,
          item.price,
          item.oldPrice ?? null,
          item.categoryId,
          item.categoryName ?? null,
          item.categorySlug ?? null,
          JSON.stringify(item.images),
          item.featured ? 1 : 0,
          item.bestseller ? 1 : 0,
          item.available ? 1 : 0,
          item.displayOrder,
          serializeWeightOptions(item),
          item.selectedWeight ?? null,
          item.allowFlavourSelection == null ? null : item.allowFlavourSelection ? 1 : 0,
          item.allowCustomMessage == null ? null : item.allowCustomMessage ? 1 : 0,
          item.customMessagePlaceholder ?? null,
          item.createdAt || now,
          now,
          item.sku || null
        )
      );
      const previous = previousProducts.get(item.id);
      indexNowUrlsByStatement.push([
        ...(previous ? [indexNowPageUrl(`/product/${encodeURIComponent(previous.slug)}`)] : []),
        indexNowPageUrl(`/product/${encodeURIComponent(item.slug)}`),
      ]);
    }

    // Execute in transaction-safe batches of 50
    const BATCH_CHUNK_SIZE = 50;
    for (let i = 0; i < statements.length; i += BATCH_CHUNK_SIZE) {
      const chunk = statements.slice(i, i + BATCH_CHUNK_SIZE);
      await env.DB.batch(chunk);
      const changedUrls = indexNowUrlsByStatement.slice(i, i + chunk.length).flat();
      scheduleIndexNowSubmission(url, env, ctx, changedUrls);
    }

    const historyRecord = {
      id: `imp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      importedAt: now,
      fileName,
      fileFormat,
      totalItems: validatedProductsToCreate.length + validatedProductsToUpdate.length + skippedCount,
      createdCount: validatedProductsToCreate.length,
      updatedCount: validatedProductsToUpdate.length,
      skippedCount,
      categoriesCreatedCount: validatedCategories.length,
      errors: [] as string[],
    };

    try {
      await env.DB.prepare(
        'INSERT INTO menu_import_history (id, imported_at, file_name, file_format, total_items, created_count, updated_count, skipped_count, categories_created_count, errors_json) VALUES (?,?,?,?,?,?,?,?,?,?)'
      ).bind(
        historyRecord.id,
        historyRecord.importedAt,
        historyRecord.fileName,
        historyRecord.fileFormat,
        historyRecord.totalItems,
        historyRecord.createdCount,
        historyRecord.updatedCount,
        historyRecord.skippedCount,
        historyRecord.categoriesCreatedCount,
        JSON.stringify(historyRecord.errors)
      ).run();
    } catch (err) {
      console.error('Failed to insert into menu_import_history table:', err);
    }

    const existingHistory = await setting<Record<string, unknown>[]>(env, 'menu_import_history', []);
    const updatedHistory = [historyRecord, ...existingHistory].slice(0, 50);
    await saveSetting(env, 'menu_import_history', updatedHistory);

    return json({ ok: true, summary: historyRecord });
  }

  return null;
}
