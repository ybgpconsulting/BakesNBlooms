/// <reference types="@cloudflare/workers-types" />
/** Customer privacy requests and marketing opt-outs: public intake plus the admin review queue. */

import type { Env, JsonObject } from './config';
import { ADMIN_PAGE_SIZE, adminPageOffset, error, invalidBodyResponse, json, readJson, resolveIdempotencyKey } from './http';

export const PRIVACY_REQUEST_STATUSES = ['pending', 'in_review', 'completed', 'rejected'] as const;
type PrivacyRequestStatus = (typeof PRIVACY_REQUEST_STATUSES)[number];

export async function handlePrivacyDataRequest(request: Request, env: Env): Promise<Response> {
  let reqBody: { idempotencyKey?: unknown; requestType?: unknown; customerName?: unknown; contactInfo?: unknown; details?: unknown };
  try { reqBody = await readJson(request); } catch (err) { return invalidBodyResponse(err, 'Invalid JSON payload.'); }
  const requestTypes = ['access', 'deletion', 'rectification'];
  const idempotencyKey = resolveIdempotencyKey(reqBody.idempotencyKey);
  const customerName = typeof reqBody.customerName === 'string' ? reqBody.customerName.trim() : '';
  const contactInfo = typeof reqBody.contactInfo === 'string' ? reqBody.contactInfo.trim() : '';
  const requestType = reqBody.requestType === undefined ? 'access' : reqBody.requestType;
  const details = reqBody.details === undefined ? '' : reqBody.details;
  if (
    !idempotencyKey
    || !customerName
    || customerName.length > 100
    || !contactInfo
    || contactInfo.length > 150
    || typeof requestType !== 'string'
    || !requestTypes.includes(requestType)
    || typeof details !== 'string'
    || details.length > 1000
  ) {
    return error('Invalid privacy request. Check the required fields and request type.', 422);
  }
  const requestId = `DR-${idempotencyKey.toUpperCase()}`;
  const now = new Date().toISOString();
  try {
    const result = await env.DB.prepare(
      'INSERT INTO privacy_data_requests (id, request_type, customer_name, contact_info, details, status, created_at) VALUES (?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING'
    ).bind(
      requestId,
      requestType,
      customerName,
      contactInfo,
      details,
      'pending',
      now
    ).run();
    if (!result.success) throw new Error('D1 did not confirm the privacy request insert.');
    const stored = await env.DB.prepare(
      'SELECT request_type, customer_name, contact_info, details FROM privacy_data_requests WHERE id = ?'
    ).bind(requestId).first<{
      request_type: string;
      customer_name: string;
      contact_info: string;
      details: string | null;
    }>();
    if (!stored) throw new Error('D1 did not return the stored privacy request.');
    if (
      stored.request_type !== requestType
      || stored.customer_name !== customerName
      || stored.contact_info !== contactInfo
      || stored.details !== details
    ) {
      return error('This request key has already been used for different request details.', 409);
    }
  } catch (err) {
    console.error('Failed to store privacy data request.', err);
    return error('Unable to record your privacy request. Please try again later.', 503);
  }
  return json({
    success: true,
    requestId,
    message: 'Your privacy data request has been recorded and is pending review. The store may contact you to verify your identity. Submission does not mean the requested action has been completed.',
    recordedAt: now,
  });
}

export async function handleMarketingUnsubscribe(request: Request, env: Env): Promise<Response> {
  let unsubBody: { idempotencyKey?: unknown; contactValue?: unknown; channel?: unknown; reason?: unknown };
  try { unsubBody = await readJson(request); } catch (err) { return invalidBodyResponse(err, 'Invalid JSON payload.'); }
  const idempotencyKey = resolveIdempotencyKey(unsubBody.idempotencyKey);
  const contactValue = typeof unsubBody.contactValue === 'string' ? unsubBody.contactValue.trim() : '';
  const channel = unsubBody.channel === undefined ? 'all' : unsubBody.channel;
  const allowedChannels = ['all', 'whatsapp', 'email'];
  const reason = unsubBody.reason === undefined ? '' : unsubBody.reason;
  if (
    !idempotencyKey
    || !contactValue
    || contactValue.length > 150
    || typeof channel !== 'string'
    || !allowedChannels.includes(channel)
    || typeof reason !== 'string'
    || reason.length > 255
  ) {
    return error('A valid contact detail, channel, and reason are required to unsubscribe.', 422);
  }
  const id = `unsub_${idempotencyKey}`;
  const now = new Date().toISOString();
  try {
    const result = await env.DB.prepare(
      'INSERT INTO marketing_unsubscribes (id, contact_value, channel, reason, created_at) VALUES (?,?,?,?,?) ON CONFLICT(id) DO NOTHING'
    ).bind(
      id,
      contactValue,
      channel,
      reason,
      now
    ).run();
    if (!result.success) throw new Error('D1 did not confirm the marketing unsubscribe insert.');
    const stored = await env.DB.prepare(
      'SELECT contact_value, channel, reason FROM marketing_unsubscribes WHERE id = ?'
    ).bind(id).first<{
      contact_value: string;
      channel: string;
      reason: string | null;
    }>();
    if (!stored) throw new Error('D1 did not return the stored unsubscribe request.');
    if (
      stored.contact_value !== contactValue
      || stored.channel !== channel
      || stored.reason !== reason
    ) {
      return error('This request key has already been used for different unsubscribe details.', 409);
    }
  } catch (err) {
    console.error('Failed to store marketing unsubscribe request.', err);
    return error('Unable to record your unsubscribe request. Please try again later.', 503);
  }
  return json({
    success: true,
    message: 'Your marketing opt-out request has been recorded.',
    recordedAt: now,
  });
}

function rowString(value: unknown): string | null {
  return value === null || value === undefined ? null : String(value);
}

/** Admin-only routes. Returns null when the path is not a request-queue route. Caller has already verified the session. */
export async function handleAdminRequests(
  path: string,
  method: string,
  url: URL,
  body: JsonObject | null,
  env: Env,
): Promise<Response | null> {
  if (path === 'admin/privacy-requests' && method === 'GET') {
    const { results } = await env.DB.prepare(
      'SELECT * FROM privacy_data_requests ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?'
    ).bind(ADMIN_PAGE_SIZE, adminPageOffset(url)).all<Record<string, unknown>>();
    return json((results ?? []).map((row) => ({
      id: String(row.id),
      requestType: String(row.request_type),
      customerName: String(row.customer_name),
      contactInfo: String(row.contact_info),
      details: rowString(row.details) ?? '',
      status: String(row.status),
      createdAt: String(row.created_at),
      resolvedAt: rowString(row.resolved_at),
    })));
  }

  if (path === 'admin/privacy-requests/status' && method === 'PUT') {
    const id = body && typeof body.id === 'string' && body.id.length <= 64 ? body.id : null;
    const status = body && typeof body.status === 'string' && (PRIVACY_REQUEST_STATUSES as readonly string[]).includes(body.status)
      ? body.status as PrivacyRequestStatus
      : null;
    if (!id || !status) return error('A valid request id and status are required.', 422);
    const resolvedAt = status === 'completed' || status === 'rejected' ? new Date().toISOString() : null;
    const result = await env.DB.prepare('UPDATE privacy_data_requests SET status = ?, resolved_at = ? WHERE id = ?')
      .bind(status, resolvedAt, id)
      .run();
    if (!result.meta?.changes) return error('Request not found.', 404);
    return json({ id, status, resolvedAt });
  }

  if (path === 'admin/unsubscribes' && method === 'GET') {
    const { results } = await env.DB.prepare(
      'SELECT * FROM marketing_unsubscribes ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?'
    ).bind(ADMIN_PAGE_SIZE, adminPageOffset(url)).all<Record<string, unknown>>();
    return json((results ?? []).map((row) => ({
      id: String(row.id),
      contactValue: String(row.contact_value),
      channel: String(row.channel),
      reason: rowString(row.reason) ?? '',
      createdAt: String(row.created_at),
      handledAt: rowString(row.handled_at),
    })));
  }

  if (path === 'admin/unsubscribes/handled' && method === 'PUT') {
    const id = body && typeof body.id === 'string' && body.id.length <= 64 ? body.id : null;
    const handled = body && typeof body.handled === 'boolean' ? body.handled : null;
    if (!id || handled === null) return error('A valid request id and handled flag are required.', 422);
    const handledAt = handled ? new Date().toISOString() : null;
    const result = await env.DB.prepare('UPDATE marketing_unsubscribes SET handled_at = ? WHERE id = ?').bind(handledAt, id).run();
    if (!result.meta?.changes) return error('Request not found.', 404);
    return json({ id, handledAt });
  }

  return null;
}
