/// <reference types="@cloudflare/workers-types" />
/** Shared request context handed to admin route modules after the session/origin gate. */

import type { Env, JsonObject } from '../config';

export interface AdminRouteContext {
  request: Request;
  env: Env;
  url: URL;
  path: string;
  method: string;
  /** Parsed JSON body for POST/PUT/PATCH, otherwise null. */
  body: JsonObject | null;
  /** ISO timestamp taken once per request. */
  now: string;
  ctx?: ExecutionContext;
}
