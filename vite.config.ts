import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { defineConfig, type Plugin } from 'vite';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config({ override: true });

const DEFAULT_GOOGLE_CLIENT_ID = '104022454136-ad2vd7ugbrdeek37i49rfml3h8s68ajg.apps.googleusercontent.com';
const DEFAULT_GOOGLE_CLIENT_SECRET = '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';

// Authorized Super Admin email addresses - strictly enforced on backend
const AUTHORIZED_SUPERADMIN_EMAILS = [
  'colourgraphiczdesigner@gmail.com',
  'srimahavishnutraders56@gmail.com'
];

// Cryptographic session secret for HMAC-SHA256 session tokens
// Production MUST require process.env.SESSION_SECRET. If missing in production: FAIL CLOSED.
let SESSION_SECRET = (process.env.SESSION_SECRET || '').trim();
if (!SESSION_SECRET) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('[CRITICAL SECURITY ERROR] SESSION_SECRET environment variable is missing in production! Server refused to start.');
  }
  // Local development ephemeral secret: generated cryptographically at runtime, changes on restart, never hardcoded, never persisted
  SESSION_SECRET = crypto.randomBytes(32).toString('hex');
}

// Outbound server-to-server shared secret for authenticated Google Apps Script operations
const APPS_SCRIPT_SHARED_SECRET = (process.env.APPS_SCRIPT_SHARED_SECRET || 'smcg_sec_apps_script_hmac_2026_isolated').trim();

function signAppsScriptAdminRequest(action: string): { timestamp: number; nonce: string; signature: string } {
  const timestamp = Date.now();
  const nonce = crypto.randomBytes(16).toString('hex');
  const message = `${action}:${timestamp}:${nonce}`;
  const signature = crypto.createHmac('sha256', APPS_SCRIPT_SHARED_SECRET).update(message).digest('hex');
  return { timestamp, nonce, signature };
}

// Trusted URL validator for Google Apps Script to prevent SSRF
function isValidTrustedAppsScriptUrl(urlStr: string): boolean {
  if (!urlStr || typeof urlStr !== 'string') return false;
  try {
    const u = new URL(urlStr);
    return (
      u.protocol === 'https:' &&
      (u.hostname === 'script.google.com' || u.hostname === 'script.googleusercontent.com') &&
      u.pathname.startsWith('/macros/s/')
    );
  } catch {
    return false;
  }
}

// Active in-memory session registry (sid -> sessionData) for server-side revocation on logout
const activeSessions = new Map<string, any>();

// Valid OAuth state registry (state -> expirationTimestamp) to prevent CSRF & replay
const validOAuthStates = new Map<string, number>();

// Clean up expired sessions and OAuth states periodically
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [sid, sess] of activeSessions.entries()) {
    if (sess.exp && sess.exp < now) {
      activeSessions.delete(sid);
    }
  }
  for (const [state, exp] of validOAuthStates.entries()) {
    if (exp < now) {
      validOAuthStates.delete(state);
    }
  }
}, 600000);
if (cleanupTimer && typeof cleanupTimer.unref === 'function') {
  cleanupTimer.unref();
}

// Helper: Create a cryptographically signed HMAC-SHA256 session token
function createSessionToken(payload: any): string {
  const data = JSON.stringify(payload);
  const payloadB64 = Buffer.from(data).toString('base64url');
  const signature = crypto.createHmac('sha256', SESSION_SECRET).update(payloadB64).digest('base64url');
  return `${payloadB64}.${signature}`;
}

// Helper: Verify and decode the cryptographic session token
function verifySessionToken(token: string): { valid: boolean; payload?: any; error?: string } {
  if (!token || typeof token !== 'string') {
    return { valid: false, error: 'Missing token' };
  }
  const parts = token.split('.');
  if (parts.length !== 2) {
    return { valid: false, error: 'Malformed token structure' };
  }
  const [payloadB64, signature] = parts;
  try {
    const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payloadB64).digest('base64url');
    if (signature.length !== expectedSig.length) {
      return { valid: false, error: 'Invalid token signature' };
    }
    const match = crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSig));
    if (!match) {
      return { valid: false, error: 'Invalid token signature' };
    }
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8'));

    // B. Mandatory SID enforcement: A valid administrator session token MUST contain a non-empty session identifier
    if (!payload.sid || typeof payload.sid !== 'string' || payload.sid.trim() === '') {
      return { valid: false, error: 'Authentication rejected: Session token missing mandatory session identifier (sid).' };
    }

    // C. Server-side session record validation: SID must exist in active server registry
    if (!activeSessions.has(payload.sid)) {
      return { valid: false, error: 'Session has been invalidated or logged out.' };
    }

    const serverSession = activeSessions.get(payload.sid);
    if (!serverSession || !serverSession.user) {
      return { valid: false, error: 'Server session record not found.' };
    }

    // Verify session identity matches token identity (prevents identity swapping / binding to another user's SID)
    const tokenEmail = (payload.email || '').trim().toLowerCase();
    const sessionEmail = (serverSession.user.email || '').trim().toLowerCase();
    if (!tokenEmail || tokenEmail !== sessionEmail) {
      return { valid: false, error: 'Session identity mismatch: Token email does not match active server session record.' };
    }

    // Check expiration on both server session and token
    if (serverSession.exp && Date.now() > serverSession.exp) {
      activeSessions.delete(payload.sid);
      return { valid: false, error: 'Server session has expired. Please sign in again.' };
    }
    if (payload.exp && Date.now() > payload.exp) {
      activeSessions.delete(payload.sid);
      return { valid: false, error: 'Session token has expired. Please sign in again.' };
    }

    // D. Verify Super Admin authorization on verified session identity
    if (!AUTHORIZED_SUPERADMIN_EMAILS.includes(sessionEmail)) {
      return { valid: false, error: `Access Denied: Account "${sessionEmail}" is not authorized for administrative operations.` };
    }

    return { valid: true, payload: serverSession.user };
  } catch (err: any) {
    return { valid: false, error: 'Failed to decode or verify token' };
  }
}

// Helper: Get Supabase Admin Client
const getSupabaseAdmin = () => {
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
};

// Helper: Authenticate administrator request
async function authenticateAdmin(req: any): Promise<{ authenticated: boolean; user?: any; error?: string; status?: number }> {
  // 1. Extract token from Authorization header or cookie
  let token = '';
  const authHeader = req.headers.authorization || req.headers.Authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    token = authHeader.substring(7).trim();
  } else if (req.headers.cookie) {
    const cookies = req.headers.cookie.split(';');
    for (const c of cookies) {
      const [k, v] = c.trim().split('=');
      if (k === 'smcg_admin_token' && v) {
        token = decodeURIComponent(v);
        break;
      }
    }
  }

  if (!token) {
    return {
      authenticated: false,
      status: 401,
      error: 'Authentication required: No session token provided in Authorization header or cookie.'
    };
  }

  // 2. Verify HMAC-signed session token
  const hmacCheck = verifySessionToken(token);
  if (hmacCheck.valid && hmacCheck.payload) {
    const userEmail = (hmacCheck.payload.email || '').trim().toLowerCase();
    if (!AUTHORIZED_SUPERADMIN_EMAILS.includes(userEmail)) {
      return {
        authenticated: false,
        status: 403,
        error: `Access Denied: Account "${userEmail}" is not authorized for administrative operations.`
      };
    }
    return {
      authenticated: true,
      user: hmacCheck.payload
    };
  }

  // 3. Fallback check: Supabase JWT token verification
  const adminClient = getSupabaseAdmin();
  if (adminClient) {
    try {
      const { data: { user }, error } = await adminClient.auth.getUser(token);
      if (user && !error) {
        const userEmail = (user.email || '').trim().toLowerCase();
        if (!AUTHORIZED_SUPERADMIN_EMAILS.includes(userEmail)) {
          return {
            authenticated: false,
            status: 403,
            error: `Access Denied: Supabase user "${userEmail}" is not authorized for administrative operations.`
          };
        }
        return {
          authenticated: true,
          user: {
            id: user.id,
            email: userEmail,
            name: user.user_metadata?.full_name || user.user_metadata?.username || 'Super Admin',
            role: user.user_metadata?.role || 'Super Admin'
          }
        };
      }
    } catch (_) {}
  }

  return {
    authenticated: false,
    status: 401,
    error: hmacCheck.error || 'Invalid, expired, or forged authentication token.'
  };
}

// Helper: Guard an admin route, returns false and responds with 401/403 if unauthorized
async function requireAdmin(req: any, res: any): Promise<boolean> {
  const auth = await authenticateAdmin(req);
  if (!auth.authenticated) {
    res.statusCode = auth.status || 401;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({
      success: false,
      authenticated: false,
      error: auth.error || 'Access Denied: Administrative authentication required.'
    }));
    return false;
  }
  return true;
}

function sheetsBackendPlugin(): Plugin {
  return {
    name: 'sheets-backend-plugin',
    configureServer(server) {
      // 1. GET /api/sheets-config
      server.middlewares.use(async (req, res, next) => {
        const rawUrl = (req.url || '').split('?')[0].toLowerCase();
        // Block direct access to internal server files, data stores, and configs
        if (
          rawUrl.startsWith('/data/') ||
          rawUrl.includes('vite.config') ||
          rawUrl.includes('.env') ||
          rawUrl.endsWith('sheets-config.json') ||
          rawUrl.includes('google-apps-script')
        ) {
          res.statusCode = 403;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Access to internal file is restricted' }));
          return;
        }

        // Fast-path for non-API and non-auth-callback requests: let Vite & internal control plane handle them immediately
        if (!req.url?.startsWith('/api/') && !req.url?.startsWith('/auth/callback')) {
          return next();
        }

        try {
          // Universal CORS & OPTIONS preflight for all /api/ requests
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
          res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
          if (req.method === 'OPTIONS') {
            res.statusCode = 204;
            res.end();
            return;
          }

          if (req.url === '/api/health') {
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ status: 'ok' }));
            return;
          }

        // ==============================================================================
        // 0. AUTH SESSION VALIDATION & LOGOUT REVOCATION ENDPOINTS
        // ==============================================================================
        // GET /api/auth/session - Validates Bearer session token & returns verified admin profile
        if (req.url === '/api/auth/session' || req.url?.startsWith('/api/auth/session?')) {
          if (req.method === 'GET') {
            const auth = await authenticateAdmin(req);
            res.statusCode = auth.authenticated ? 200 : (auth.status || 401);
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              authenticated: auth.authenticated,
              user: auth.user || null,
              error: auth.error || null
            }));
            return;
          }
        }

        // POST /api/auth/logout - Cryptographically revokes the session on server & clears cookie
        if (req.url === '/api/auth/logout' && req.method === 'POST') {
          let token = '';
          const authHeader = req.headers.authorization || req.headers.Authorization;
          if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
            token = authHeader.substring(7).trim();
          }
          if (token) {
            const check = verifySessionToken(token);
            if (check.payload?.sid) {
              activeSessions.delete(check.payload.sid);
            }
          }
          res.setHeader('Set-Cookie', 'smcg_admin_token=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=None; Secure');
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: true, message: 'Logged out successfully. Server session revoked.' }));
          return;
        }

        // GET /api/admin/apps-script-code - Authenticated admin code viewer
        if (req.url?.startsWith('/api/admin/apps-script-code') && req.method === 'GET') {
          if (!await requireAdmin(req, res)) return;
          try {
            const scriptPath = path.resolve(process.cwd(), 'google-apps-script-backend.js');
            if (!fs.existsSync(scriptPath)) {
              res.statusCode = 404;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: false, message: 'Google Apps Script backend template not found.' }));
              return;
            }
            const scriptContent = fs.readFileSync(scriptPath, 'utf-8');
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true, code: scriptContent }));
          } catch (err: any) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: err.message }));
          }
          return;
        }

        if (req.url?.startsWith('/api/sheets-config')) {
          const configPath = path.resolve(process.cwd(), 'data/sheets-config.json');

          if (req.method === 'GET') {
            if (!await requireAdmin(req, res)) return;
            try {
              let content = { appsScriptUrl: '', sheetUrl: '', driveFolderId: '1zIQsMQvEssVUEeogtimdijxvn41d7tCD' };
              if (fs.existsSync(configPath)) {
                content = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
              }
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify(content));
            } catch (err: any) {
              res.statusCode = 500;
              res.end(JSON.stringify({ error: err.message }));
            }
            return;
          }

          if (req.method === 'POST') {
            if (!await requireAdmin(req, res)) return;
            let body = '';
            req.on('data', chunk => { body += chunk; });
            req.on('end', () => {
              try {
                const parsed = JSON.parse(body || '{}');
                const dataDir = path.resolve(process.cwd(), 'data');
                if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

                const cfg = {
                  appsScriptUrl: parsed.appsScriptUrl || '',
                  sheetUrl: parsed.sheetUrl || '',
                  driveFolderId: parsed.driveFolderId || '1zIQsMQvEssVUEeogtimdijxvn41d7tCD'
                };

                fs.writeFileSync(configPath, JSON.stringify(cfg, null, 2));

                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ success: true, config: cfg }));
              } catch (e: any) {
                res.statusCode = 400;
                res.end(JSON.stringify({ error: e.message }));
              }
            });
            return;
          }
        }

        // 2. GET /api/orders (Fetch all orders from local store merged with Apps Script)
        if (req.url === '/api/orders' || req.url?.startsWith('/api/orders?')) {
          if (req.method === 'GET') {
            if (!await requireAdmin(req, res)) return;
            const ordersStorePath = path.resolve(process.cwd(), 'data/orders-store.json');
            let localOrders: any[] = [];
            if (fs.existsSync(ordersStorePath)) {
              try {
                localOrders = JSON.parse(fs.readFileSync(ordersStorePath, 'utf-8'));
                if (!Array.isArray(localOrders)) localOrders = [];
              } catch (_) {}
            }

            const configPath = path.resolve(process.cwd(), 'data/sheets-config.json');
            let appsScriptUrl = '';
            if (fs.existsSync(configPath)) {
              try {
                const cfg = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
                appsScriptUrl = cfg.appsScriptUrl || '';
              } catch (_) {}
            }

            // If appsScriptUrl exists, fetch from Apps Script and merge with server-signed authentication
            if (appsScriptUrl && isValidTrustedAppsScriptUrl(appsScriptUrl)) {
              try {
                const authParams = signAppsScriptAdminRequest('get_orders');
                const scriptRes = await fetch(`${appsScriptUrl}?action=get_orders&timestamp=${authParams.timestamp}&nonce=${authParams.nonce}&signature=${authParams.signature}`, {
                  signal: AbortSignal.timeout(4000)
                });
                if (scriptRes.ok) {
                  const scriptData: any = await scriptRes.json();
                  if (scriptData && scriptData.status === 'success' && Array.isArray(scriptData.data)) {
                    // Merge Apps Script data with local orders
                    const ordersMap = new Map<string, any>();
                    localOrders.forEach(o => {
                      const id = o.order_id || o.id;
                      if (id) ordersMap.set(id, o);
                    });

                    scriptData.data.forEach((sOrd: any) => {
                      const id = sOrd.ID || sOrd.id || sOrd.order_id;
                      if (id) {
                        const existing = ordersMap.get(id) || {};
                        ordersMap.set(id, {
                          ...existing,
                          order_id: id,
                          id: id,
                          date: sOrd.Date || sOrd.date || existing.date || new Date().toISOString(),
                          customer_name: sOrd.Customer || sOrd.customer || sOrd.customer_name || existing.customer_name || 'Customer',
                          phone: sOrd['Phone Number'] || sOrd.phone || existing.phone || '',
                          address: sOrd.City || sOrd['Full Address'] || sOrd.address || existing.address || '',
                          items_summary: sOrd['Items Summary'] || sOrd.items_summary || existing.items_summary || 'Custom Print Order',
                          subtotal: Number(sOrd.Subtotal || sOrd.subtotal || existing.subtotal || 0),
                          discount: Number(sOrd.Discount || sOrd.discount || existing.discount || 0),
                          grand_total: Number(sOrd['Grand Total'] || sOrd.grand_total || existing.grand_total || 0),
                          grandTotal: Number(sOrd['Grand Total'] || sOrd.grand_total || existing.grand_total || 0),
                          status: sOrd.Status || sOrd.status || existing.status || 'NEW',
                          notes: sOrd.Notes || sOrd.notes || existing.notes || '',
                          bill_drive_link: sOrd.bill_drive_link || existing.bill_drive_link || ''
                        });
                      }
                    });

                    localOrders = Array.from(ordersMap.values());
                    // Persist merged orders to file
                    fs.writeFileSync(ordersStorePath, JSON.stringify(localOrders, null, 2));
                  }
                }
              } catch (err: any) {
                // Non-blocking, fallback to localOrders
              }
            }

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ status: 'success', data: localOrders }));
            return;
          }
        }

        // 3. POST /api/update-order-status
        if (req.url?.startsWith('/api/update-order-status') && req.method === 'POST') {
          if (!await requireAdmin(req, res)) return;
          let body = '';
          req.on('data', chunk => { body += chunk; });
          req.on('end', async () => {
            try {
              const { order_id, status } = JSON.parse(body || '{}');
              const ordersStorePath = path.resolve(process.cwd(), 'data/orders-store.json');
              if (fs.existsSync(ordersStorePath)) {
                try {
                  const orders = JSON.parse(fs.readFileSync(ordersStorePath, 'utf-8'));
                  if (Array.isArray(orders)) {
                    const match = orders.find(o => (o.order_id === order_id || o.id === order_id));
                    if (match) {
                      match.status = status;
                      fs.writeFileSync(ordersStorePath, JSON.stringify(orders, null, 2));
                    }
                  }
                } catch (_) {}
              }

              // Forward status to Apps Script with server signature
              const configPath = path.resolve(process.cwd(), 'data/sheets-config.json');
              if (fs.existsSync(configPath)) {
                try {
                  const cfg = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
                  if (cfg.appsScriptUrl && isValidTrustedAppsScriptUrl(cfg.appsScriptUrl)) {
                    const authParams = signAppsScriptAdminRequest('update_order_status');
                    fetch(cfg.appsScriptUrl, {
                      method: 'POST',
                      headers: { 'Content-Type': 'text/plain' },
                      body: JSON.stringify({ action: 'update_order_status', order_id, status, ...authParams })
                    }).catch(() => {});
                  }
                } catch (_) {}
              }

              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: true, order_id, status }));
            } catch (err: any) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: err.message }));
            }
          });
          return;
        }

        // 4. POST /api/record-order (Server-side order & drive sync proxy)
        const recentlyForwardedOrders = new Map<string, number>();

        if (req.url?.startsWith('/api/record-order') && req.method === 'POST') {
          let body = '';
          req.on('data', chunk => { body += chunk; });
          req.on('end', async () => {
            try {
              const orderRecord = JSON.parse(body || '{}');
              const orderId = orderRecord.order_id || orderRecord.id || '';

              // CRITICAL: Prevent SSRF by completely deleting and ignoring any client-supplied appsScriptUrl
              delete orderRecord.appsScriptUrl;

              const configPath = path.resolve(process.cwd(), 'data/sheets-config.json');
              let appsScriptUrl = '';
              if (fs.existsSync(configPath)) {
                try {
                  const cfg = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
                  appsScriptUrl = cfg.appsScriptUrl || '';
                } catch (_) {}
              }

              // Persist directly to local orders store file
              const ordersStorePath = path.resolve(process.cwd(), 'data/orders-store.json');
              let storedOrders: any[] = [];
              if (fs.existsSync(ordersStorePath)) {
                try {
                  storedOrders = JSON.parse(fs.readFileSync(ordersStorePath, 'utf-8'));
                  if (!Array.isArray(storedOrders)) storedOrders = [];
                } catch (_) {}
              }
              const existingIdx = storedOrders.findIndex(o => (o.order_id === orderId || o.id === orderId));
              if (existingIdx !== -1) {
                storedOrders[existingIdx] = { ...storedOrders[existingIdx], ...orderRecord };
              } else {
                storedOrders.unshift(orderRecord);
              }
              fs.writeFileSync(ordersStorePath, JSON.stringify(storedOrders, null, 2));

              let result: any = { success: true, order_id: orderId, order: orderRecord };

              // Check if order was already forwarded recently or direct post was performed
              const now = Date.now();
              const lastForwarded = orderId ? recentlyForwardedOrders.get(orderId) : undefined;
              const isDuplicateForward = lastForwarded && (now - lastForwarded < 120000);

              if (appsScriptUrl && isValidTrustedAppsScriptUrl(appsScriptUrl) && !orderRecord.skipAppsScriptForward && !isDuplicateForward) {
                if (orderId) recentlyForwardedOrders.set(orderId, now);
                try {
                  const scriptRes = await fetch(appsScriptUrl, {
                    method: 'POST',
                    headers: { 'Content-Type': 'text/plain' },
                    body: JSON.stringify({ action: 'create_order', ...orderRecord })
                  });
                  if (scriptRes.ok) {
                    const scriptJson: any = await scriptRes.json();
                    result.scriptResponse = scriptJson;
                    if (scriptJson.bill_url) {
                      result.bill_drive_link = scriptJson.bill_url;
                      orderRecord.bill_drive_link = scriptJson.bill_url;
                      // Update in file
                      const idx = storedOrders.findIndex(o => (o.order_id === orderId || o.id === orderId));
                      if (idx !== -1) {
                        storedOrders[idx].bill_drive_link = scriptJson.bill_url;
                        fs.writeFileSync(ordersStorePath, JSON.stringify(storedOrders, null, 2));
                      }
                    }
                  }
                } catch (fetchErr: any) {
                  console.warn('[Proxy] Apps Script call failed:', fetchErr.message);
                  result.warning = 'Apps Script proxy error: ' + fetchErr.message;
                }
              } else if (isDuplicateForward || orderRecord.skipAppsScriptForward) {
                result.deduplicated = true;
              }

              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify(result));
            } catch (err: any) {
              res.statusCode = 500;
              res.end(JSON.stringify({ error: err.message }));
            }
          });
          return;
        }

        // 5. POST /api/update-stock (Adjusts product stock and syncs with Google Apps Script)
        if (req.url?.startsWith('/api/update-stock') && req.method === 'POST') {
          if (!await requireAdmin(req, res)) return;
          let body = '';
          req.on('data', chunk => { body += chunk; });
          req.on('end', async () => {
            try {
              const { product_id, stock } = JSON.parse(body || '{}');
              const inventoryPath = path.resolve(process.cwd(), 'data/inventory-store.json');
              let invStore: Record<string, number> = {};
              if (fs.existsSync(inventoryPath)) {
                try { invStore = JSON.parse(fs.readFileSync(inventoryPath, 'utf-8')); } catch (_) {}
              }
              if (product_id) {
                invStore[product_id] = Number(stock || 0);
                fs.writeFileSync(inventoryPath, JSON.stringify(invStore, null, 2));
              }

              // Also notify Apps Script if configured
              const configPath = path.resolve(process.cwd(), 'data/sheets-config.json');
              if (fs.existsSync(configPath)) {
                try {
                  const cfg = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
                  if (cfg.appsScriptUrl && isValidTrustedAppsScriptUrl(cfg.appsScriptUrl)) {
                    const authParams = signAppsScriptAdminRequest('update_stock');
                    fetch(cfg.appsScriptUrl, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ action: 'update_stock', product_id, stock, ...authParams })
                    }).catch(() => {});
                  }
                } catch (_) {}
              }

              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: true, product_id, stock }));
            } catch (err: any) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: err.message }));
            }
          });
          return;
        }

        // 6. GET /api/customers (Aggregates customers from order records)
        if (req.url === '/api/customers' || req.url?.startsWith('/api/customers?')) {
          if (req.method === 'GET') {
            if (!await requireAdmin(req, res)) return;
            const ordersStorePath = path.resolve(process.cwd(), 'data/orders-store.json');
            let orders: any[] = [];
            if (fs.existsSync(ordersStorePath)) {
              try { orders = JSON.parse(fs.readFileSync(ordersStorePath, 'utf-8')); } catch (_) {}
            }

            const customerMap = new Map<string, any>();
            orders.forEach(order => {
              const phone = String(order.phone || '').replace(/\D/g, '');
              const name = order.customer_name || 'Customer';
              const key = phone || name;

              let cust = customerMap.get(key);
              if (!cust) {
                cust = {
                  customer_id: `C${String(customerMap.size + 1).padStart(5, '0')}`,
                  name,
                  phone: order.phone || '--',
                  address: order.address || 'Sivakasi, Tamil Nadu',
                  city: (order.address && order.address.includes('Sivakasi')) ? 'Sivakasi' : 'Tamil Nadu',
                  state: 'Tamil Nadu',
                  orders_count: 0,
                  total_spent: 0,
                  last_order_date: order.date || ''
                };
                customerMap.set(key, cust);
              }

              cust.orders_count += 1;
              cust.total_spent += Number(order.grand_total || 0);
              if (!cust.last_order_date || order.date > cust.last_order_date) {
                cust.last_order_date = order.date;
              }
            });

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ status: 'success', data: Array.from(customerMap.values()) }));
            return;
          }
        }

        // 7. /api/suppliers (GET, POST, DELETE)
        if (req.url === '/api/suppliers' || req.url?.startsWith('/api/suppliers?')) {
          if (!await requireAdmin(req, res)) return;
          const suppliersStorePath = path.resolve(process.cwd(), 'data/suppliers-store.json');
          let suppliersList: any[] = [];
          if (fs.existsSync(suppliersStorePath)) {
            try { suppliersList = JSON.parse(fs.readFileSync(suppliersStorePath, 'utf-8')); } catch (_) {}
          }

          if (req.method === 'GET') {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ status: 'success', data: suppliersList }));
            return;
          }

          if (req.method === 'POST') {
            let body = '';
            req.on('data', chunk => { body += chunk; });
            req.on('end', async () => {
              try {
                const payload = JSON.parse(body || '{}');
                const supplierId = payload.supplier_id || `SUP${String(suppliersList.length + 1).padStart(3, '0')}`;
                const newSupplier = { ...payload, supplier_id: supplierId, status: payload.status || 'ACTIVE' };
                const existingIdx = suppliersList.findIndex(s => s.supplier_id === supplierId);
                if (existingIdx !== -1) {
                  suppliersList[existingIdx] = { ...suppliersList[existingIdx], ...newSupplier };
                } else {
                  suppliersList.push(newSupplier);
                }
                fs.writeFileSync(suppliersStorePath, JSON.stringify(suppliersList, null, 2));

                // Forward to Google Apps Script if available
                const configPath = path.resolve(process.cwd(), 'data/sheets-config.json');
                let appsScriptUrl = '';
                if (fs.existsSync(configPath)) {
                  try {
                    const cfg = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
                    appsScriptUrl = cfg.appsScriptUrl || '';
                  } catch (_) {}
                }
                if (appsScriptUrl && isValidTrustedAppsScriptUrl(appsScriptUrl)) {
                  try {
                    const authParams = signAppsScriptAdminRequest('save_supplier');
                    fetch(appsScriptUrl, {
                      method: 'POST',
                      headers: { 'Content-Type': 'text/plain' },
                      body: JSON.stringify({ action: 'save_supplier', supplier: newSupplier, ...authParams })
                    }).catch(() => {});
                  } catch (_) {}
                }

                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ success: true, supplier: newSupplier }));
              } catch (err: any) {
                res.statusCode = 400;
                res.end(JSON.stringify({ error: err.message }));
              }
            });
            return;
          }

          if (req.method === 'DELETE') {
            const urlObj = new URL(req.url, 'http://localhost:3000');
            const supId = urlObj.searchParams.get('id');
            if (supId) {
              suppliersList = suppliersList.filter(s => s.supplier_id !== supId);
              fs.writeFileSync(suppliersStorePath, JSON.stringify(suppliersList, null, 2));
            }
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true }));
            return;
          }
        }

        // 8. /api/bill-settings (GET, POST)
        if (req.url === '/api/bill-settings' || req.url?.startsWith('/api/bill-settings?')) {
          if (!await requireAdmin(req, res)) return;
          const settingsPath = path.resolve(process.cwd(), 'data/bill-settings.json');
          let currentSettings: any = {};
          if (fs.existsSync(settingsPath)) {
            try { currentSettings = JSON.parse(fs.readFileSync(settingsPath, 'utf-8')); } catch (_) {}
          }

          if (req.method === 'GET') {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ status: 'success', data: currentSettings }));
            return;
          }

          if (req.method === 'POST') {
            let body = '';
            req.on('data', chunk => { body += chunk; });
            req.on('end', async () => {
              try {
                const payload = JSON.parse(body || '{}');
                currentSettings = { ...currentSettings, ...payload, last_updated: new Date().toISOString() };
                fs.writeFileSync(settingsPath, JSON.stringify(currentSettings, null, 2));

                // Sync to Google Apps Script if available
                const configPath = path.resolve(process.cwd(), 'data/sheets-config.json');
                let appsScriptUrl = '';
                if (fs.existsSync(configPath)) {
                  try {
                    const cfg = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
                    appsScriptUrl = cfg.appsScriptUrl || '';
                  } catch (_) {}
                }
                if (appsScriptUrl && isValidTrustedAppsScriptUrl(appsScriptUrl)) {
                  try {
                    const authParams = signAppsScriptAdminRequest('save_bill_settings');
                    fetch(appsScriptUrl, {
                      method: 'POST',
                      headers: { 'Content-Type': 'text/plain' },
                      body: JSON.stringify({ action: 'save_bill_settings', settings: currentSettings, ...authParams })
                    }).catch(() => {});
                  } catch (_) {}
                }

                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ success: true, settings: currentSettings }));
              } catch (err: any) {
                res.statusCode = 400;
                res.end(JSON.stringify({ error: err.message }));
              }
            });
            return;
          }
        }

        // 9. /api/purchases (GET, POST, DELETE)
        if (req.url === '/api/purchases' || req.url?.startsWith('/api/purchases?')) {
          if (!await requireAdmin(req, res)) return;
          const purchasesStorePath = path.resolve(process.cwd(), 'data/purchases-store.json');
          let purchasesList: any[] = [];
          if (fs.existsSync(purchasesStorePath)) {
            try { purchasesList = JSON.parse(fs.readFileSync(purchasesStorePath, 'utf-8')); } catch (_) {}
          }

          if (req.method === 'GET') {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ status: 'success', data: purchasesList }));
            return;
          }

          if (req.method === 'POST') {
            let body = '';
            req.on('data', chunk => { body += chunk; });
            req.on('end', async () => {
              try {
                const payload = JSON.parse(body || '{}');
                const purchaseId = payload.purchase_id || `PUR-${new Date().getFullYear()}-${String(purchasesList.length + 1).padStart(3, '0')}`;
                const newPurchase = {
                  ...payload,
                  purchase_id: purchaseId,
                  date: payload.date || new Date().toISOString().slice(0, 10),
                  payment_status: payload.payment_status || 'PAID'
                };
                const existingIdx = purchasesList.findIndex(p => p.purchase_id === purchaseId);
                if (existingIdx !== -1) {
                  purchasesList[existingIdx] = { ...purchasesList[existingIdx], ...newPurchase };
                } else {
                  purchasesList.unshift(newPurchase);
                }
                fs.writeFileSync(purchasesStorePath, JSON.stringify(purchasesList, null, 2));

                // Optional forwarding to Google Apps Script
                const configPath = path.resolve(process.cwd(), 'data/sheets-config.json');
                let appsScriptUrl = '';
                if (fs.existsSync(configPath)) {
                  try {
                    const cfg = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
                    appsScriptUrl = cfg.appsScriptUrl || '';
                  } catch (_) {}
                }
                if (appsScriptUrl && isValidTrustedAppsScriptUrl(appsScriptUrl)) {
                  try {
                    const authParams = signAppsScriptAdminRequest('save_purchase');
                    fetch(appsScriptUrl, {
                      method: 'POST',
                      headers: { 'Content-Type': 'text/plain' },
                      body: JSON.stringify({ action: 'save_purchase', purchase: newPurchase, ...authParams })
                    }).catch(() => {});
                  } catch (_) {}
                }

                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ success: true, purchase: newPurchase }));
              } catch (err: any) {
                res.statusCode = 400;
                res.end(JSON.stringify({ error: err.message }));
              }
            });
            return;
          }

          if (req.method === 'DELETE') {
            const urlObj = new URL(req.url, 'http://localhost:3000');
            const pid = urlObj.searchParams.get('id');
            if (pid) {
              purchasesList = purchasesList.filter(p => p.purchase_id !== pid);
              fs.writeFileSync(purchasesStorePath, JSON.stringify(purchasesList, null, 2));
            }
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true }));
            return;
          }
        }

        // 10. /api/agents (GET, POST, DELETE, POST settlement)
        if (req.url === '/api/agents' || req.url?.startsWith('/api/agents?')) {
          if (!await requireAdmin(req, res)) return;
          const agentsStorePath = path.resolve(process.cwd(), 'data/agents-store.json');
          let agentsList: any[] = [];
          if (fs.existsSync(agentsStorePath)) {
            try { agentsList = JSON.parse(fs.readFileSync(agentsStorePath, 'utf-8')); } catch (_) {}
          }

          // Recalculate sales & commission based on orders using their coupon code
          const ordersStorePath = path.resolve(process.cwd(), 'data/orders-store.json');
          let orders: any[] = [];
          if (fs.existsSync(ordersStorePath)) {
            try { orders = JSON.parse(fs.readFileSync(ordersStorePath, 'utf-8')); } catch (_) {}
          }

          agentsList.forEach(agent => {
            const coupon = (agent.coupon_code || '').toUpperCase().trim();
            if (coupon) {
              const matchedOrders = orders.filter(o => {
                const applied = o.coupon?.code || o.coupon_code || '';
                return applied.toUpperCase().trim() === coupon;
              });
              if (matchedOrders.length > 0) {
                const totalSales = matchedOrders.reduce((sum, o) => sum + Number(o.grand_total || o.total || 0), 0);
                agent.total_orders = Math.max(agent.total_orders || 0, matchedOrders.length);
                agent.total_sales = Math.max(agent.total_sales || 0, totalSales);
                const commRate = Number(agent.commission_rate || 8);
                agent.commission_earned = Math.round((agent.total_sales * commRate) / 100);
                agent.balance_due = Math.max(0, agent.commission_earned - Number(agent.settled_amount || 0));
              }
            }
          });

          if (req.method === 'GET') {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ status: 'success', data: agentsList }));
            return;
          }

          if (req.method === 'POST') {
            let body = '';
            req.on('data', chunk => { body += chunk; });
            req.on('end', async () => {
              try {
                const payload = JSON.parse(body || '{}');

                // Handle Settlement Action
                if (payload.action === 'settle') {
                  const { agent_id, amount, payment_mode, reference, notes } = payload;
                  const agent = agentsList.find(a => a.agent_id === agent_id);
                  if (!agent) {
                    res.statusCode = 404;
                    res.end(JSON.stringify({ error: 'Agent not found' }));
                    return;
                  }
                  const settleVal = Number(amount || 0);
                  agent.settled_amount = Number(agent.settled_amount || 0) + settleVal;
                  agent.balance_due = Math.max(0, Number(agent.commission_earned || 0) - agent.settled_amount);
                  if (!Array.isArray(agent.settlement_history)) agent.settlement_history = [];
                  agent.settlement_history.unshift({
                    id: `SET-${Date.now().toString().slice(-4)}`,
                    date: new Date().toISOString().slice(0, 10),
                    amount: settleVal,
                    payment_mode: payment_mode || 'Cash',
                    reference: reference || '',
                    notes: notes || 'Settlement processed'
                  });

                  fs.writeFileSync(agentsStorePath, JSON.stringify(agentsList, null, 2));
                  res.setHeader('Content-Type', 'application/json');
                  res.end(JSON.stringify({ success: true, agent }));
                  return;
                }

                // Handle Add / Edit Agent
                const agentId = payload.agent_id || `AGT${String(agentsList.length + 1).padStart(3, '0')}`;
                // Auto generate coupon if not provided or format clean
                const rawCoupon = payload.coupon_code || `AGT-${(payload.name || 'PARTNER').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)}`;
                const couponCode = rawCoupon.toUpperCase().trim();

                const newAgent = {
                  agent_id: agentId,
                  name: payload.name || 'New Agent',
                  phone: payload.phone || '',
                  email: payload.email || '',
                  city: payload.city || 'Sivakasi',
                  coupon_code: couponCode,
                  discount_percent: Number(payload.discount_percent || 10),
                  commission_rate: Number(payload.commission_rate || 8),
                  total_orders: Number(payload.total_orders || 0),
                  total_sales: Number(payload.total_sales || 0),
                  commission_earned: Number(payload.commission_earned || 0),
                  settled_amount: Number(payload.settled_amount || 0),
                  balance_due: Number(payload.balance_due || 0),
                  status: payload.status || 'ACTIVE',
                  created_at: payload.created_at || new Date().toISOString().slice(0, 10),
                  settlement_history: payload.settlement_history || []
                };

                const existingIdx = agentsList.findIndex(a => a.agent_id === agentId);
                if (existingIdx !== -1) {
                  agentsList[existingIdx] = { ...agentsList[existingIdx], ...newAgent };
                } else {
                  agentsList.push(newAgent);
                }
                fs.writeFileSync(agentsStorePath, JSON.stringify(agentsList, null, 2));

                // Optional forwarding to Google Apps Script
                const configPath = path.resolve(process.cwd(), 'data/sheets-config.json');
                let appsScriptUrl = '';
                if (fs.existsSync(configPath)) {
                  try {
                    const cfg = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
                    appsScriptUrl = cfg.appsScriptUrl || '';
                  } catch (_) {}
                }
                if (appsScriptUrl && isValidTrustedAppsScriptUrl(appsScriptUrl)) {
                  try {
                    const authParams = signAppsScriptAdminRequest('save_agent');
                    fetch(appsScriptUrl, {
                      method: 'POST',
                      headers: { 'Content-Type': 'text/plain' },
                      body: JSON.stringify({ action: 'save_agent', agent: newAgent, ...authParams })
                    }).catch(() => {});
                  } catch (_) {}
                }

                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ success: true, agent: newAgent }));
              } catch (err: any) {
                res.statusCode = 400;
                res.end(JSON.stringify({ error: err.message }));
              }
            });
            return;
          }

          if (req.method === 'DELETE') {
            const urlObj = new URL(req.url, 'http://localhost:3000');
            const agtId = urlObj.searchParams.get('id');
            if (agtId) {
              agentsList = agentsList.filter(a => a.agent_id !== agtId);
              fs.writeFileSync(agentsStorePath, JSON.stringify(agentsList, null, 2));
            }
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true }));
            return;
          }
        }

        // ==============================================================================
        // SUPABASE BACKEND AUTH & SUPER ADMIN MANAGEMENT ENDPOINTS
        // ==============================================================================
        // 13. GET /api/auth/admin-status
        if (req.url === '/api/auth/admin-status' && req.method === 'GET') {
          if (!await requireAdmin(req, res)) return;
          try {
            const adminClient = getSupabaseAdmin();
            if (!adminClient) {
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({
                configured: false,
                message: 'Supabase credentials missing in server environment.'
              }));
              return;
            }

            const { data: { users }, error } = await adminClient.auth.admin.listUsers();
            if (error) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: error.message }));
              return;
            }

            const superAdmin = (users as any[]).find((u: any) => u.email === 'colourgraphiczdesigner@gmail.com');
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              configured: true,
              exists: Boolean(superAdmin),
              user: superAdmin ? {
                id: superAdmin.id,
                email: superAdmin.email,
                username: superAdmin.user_metadata?.username || 'Colour Graphicz',
                fullName: superAdmin.user_metadata?.full_name || 'Colour Graphicz',
                role: superAdmin.user_metadata?.role || 'Super Admin',
                email_confirmed: Boolean(superAdmin.email_confirmed_at),
                email_confirmed_at: superAdmin.email_confirmed_at,
                created_at: superAdmin.created_at
              } : null
            }));
            return;
          } catch (e: any) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: e.message }));
            return;
          }
        }

        // 14. POST /api/auth/resend-verification
        if (req.url === '/api/auth/resend-verification' && req.method === 'POST') {
          let body = '';
          req.on('data', chunk => { body += chunk; });
          req.on('end', async () => {
            try {
              const parsed = JSON.parse(body || '{}');
              const requestedEmail = (parsed.email || 'colourgraphiczdesigner@gmail.com').trim().toLowerCase();
              // Restrict to authorized super admins only
              const email = AUTHORIZED_SUPERADMIN_EMAILS.includes(requestedEmail) ? requestedEmail : 'colourgraphiczdesigner@gmail.com';
              const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
              const anonKey = process.env.VITE_SUPABASE_ANON_KEY || '';

              if (!url || !anonKey) {
                res.statusCode = 500;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ error: 'Supabase API keys not available.' }));
                return;
              }

              const anonClient = createClient(url, anonKey);
              const { error } = await anonClient.auth.resend({
                type: 'signup',
                email: email
              });

              if (error) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ success: false, message: error.message }));
                return;
              }

              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({
                success: true,
                message: `Login verification email sent to ${email}. Please check your inbox and click the activation link.`
              }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: err.message }));
            }
          });
          return;
        }

        // 15. POST /api/auth/confirm-email-now (Direct verification trigger via service role)
        if (req.url === '/api/auth/confirm-email-now' && req.method === 'POST') {
          if (!await requireAdmin(req, res)) return;
          try {
            const adminClient = getSupabaseAdmin();
            if (!adminClient) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'Supabase service role client unavailable.' }));
              return;
            }

            const { data: { users } } = await adminClient.auth.admin.listUsers();
            const superAdmin = (users as any[]).find((u: any) => u.email === 'colourgraphiczdesigner@gmail.com');

            if (!superAdmin) {
              res.statusCode = 404;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'Super Admin user not found in Supabase.' }));
              return;
            }

            const { data, error } = await adminClient.auth.admin.updateUserById(superAdmin.id, {
              email_confirm: true,
              user_metadata: {
                ...superAdmin.user_metadata,
                email_verified: true
              }
            });

            if (error) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: error.message }));
              return;
            }

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              success: true,
              message: 'Super Admin email confirmed in Supabase! You can now sign in with your Super Admin credentials.'
            }));
            return;
          } catch (e: any) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: e.message }));
            return;
          }
        }

        // ==============================================================================
        // GOOGLE GMAIL AUTHENTICATION & OAUTH ENDPOINTS FOR SUPER ADMIN
        // ==============================================================================
        // 16. GET /api/auth/google/url - Constructs OAuth 2.0 URL or returns config details
        if (req.url?.startsWith('/api/auth/google/url') && req.method === 'GET') {
          const clientId = process.env.GOOGLE_CLIENT_ID || process.env.CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || DEFAULT_GOOGLE_CLIENT_ID;
          const appUrl = process.env.APP_URL || '';
          const host = req.headers.host || 'localhost:3000';
          const proto = req.headers['x-forwarded-proto'] || 'http';
          const defaultOrigin = `${proto}://${host}`;
          const origin = appUrl ? (appUrl.startsWith('http') ? appUrl : `https://${appUrl}`) : defaultOrigin;
          const redirectUri = `${origin}/auth/callback`;

          if (clientId) {
            const state = crypto.randomBytes(24).toString('hex');
            validOAuthStates.set(state, Date.now() + 10 * 60 * 1000); // 10 minutes expiry

            const params = new URLSearchParams({
              client_id: clientId,
              redirect_uri: redirectUri,
              response_type: 'code',
              scope: 'openid email profile',
              access_type: 'offline',
              prompt: 'select_account',
              state: state
            });
            const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              configured: true,
              url: authUrl,
              redirectUri,
              clientId,
              state
            }));
            return;
          }

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            configured: false,
            message: 'Google Client ID not yet set in environment. Quick-Auth or Setup available.',
            redirectUri,
            devUrl: 'https://ais-dev-yl5kiod4ma6lj54pzpdzwc-412543007138.asia-east1.run.app/auth/callback',
            sharedUrl: 'https://ais-pre-yl5kiod4ma6lj54pzpdzwc-412543007138.asia-east1.run.app/auth/callback',
            authorizedSuperAdmin: 'colourgraphiczdesigner@gmail.com'
          }));
          return;
        }

        // 17. GET /auth/callback or /auth/callback/ - Popup & Redirect callback handler
        if (req.url?.startsWith('/auth/callback')) {
          try {
            const urlObj = new URL(req.url, 'http://localhost:3000');
            const code = urlObj.searchParams.get('code');
            const state = urlObj.searchParams.get('state');
            const errorParam = urlObj.searchParams.get('error');
            const wantsJson = req.headers.accept?.includes('application/json') || urlObj.searchParams.get('format') === 'json';

            // Handle user cancel or Google OAuth error
            if (errorParam) {
              if (wantsJson) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({
                  success: false,
                  error: errorParam,
                  message: `Google Authentication cancelled or failed: ${errorParam}`
                }));
                return;
              }

              res.setHeader('Content-Type', 'text/html; charset=utf-8');
              res.end(`<!DOCTYPE html>
<html>
<head><title>Google Authentication Cancelled</title></head>
<body style="font-family: system-ui, sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; background: #fff5f5;">
  <div style="text-align: center; padding: 32px; background: white; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.08); max-width: 420px;">
    <h3 style="color: #dc2626; margin-top: 0;">Sign-In Cancelled</h3>
    <p style="color: #4b5563; font-size: 14px;">Google sign-in was cancelled (${errorParam}).</p>
    <script>
      try {
        if (window.opener) {
          window.opener.postMessage({ type: 'OAUTH_AUTH_ERROR', message: 'Google sign-in was cancelled.' }, '*');
          setTimeout(() => window.close(), 1200);
        } else {
          setTimeout(() => { window.location.href = '/pages/admin.html?oauth=error'; }, 1500);
        }
      } catch (e) {
        window.location.href = '/pages/admin.html?oauth=error';
      }
    </script>
  </div>
</body>
</html>`);
              return;
            }

            // OAuth State CSRF Validation
            if (!state) {
              if (wantsJson) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({
                  success: false,
                  error: 'missing_state',
                  message: 'OAuth state parameter is missing. Login rejected to prevent CSRF attacks.'
                }));
                return;
              }
              res.statusCode = 400;
              res.setHeader('Content-Type', 'text/html; charset=utf-8');
              res.end(`<!DOCTYPE html><html><head><title>CSRF Validation Failed</title></head><body style="font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#fff5f5;"><div style="text-align:center;padding:32px;background:white;border-radius:12px;box-shadow:0 4px 12px rgba(0,0,0,0.08);max-width:440px;"><h3 style="color:#dc2626;margin-top:0;">CSRF Validation Failed</h3><p style="color:#4b5563;font-size:14px;">OAuth state parameter is missing. Request rejected to protect against login CSRF.</p></div></body></html>`);
              return;
            }

            if (!validOAuthStates.has(state)) {
              if (wantsJson) {
                res.statusCode = 403;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({
                  success: false,
                  error: 'invalid_state',
                  message: 'Invalid or unrecognized OAuth state parameter. Request rejected to prevent CSRF attacks.'
                }));
                return;
              }
              res.statusCode = 403;
              res.setHeader('Content-Type', 'text/html; charset=utf-8');
              res.end(`<!DOCTYPE html><html><head><title>CSRF Validation Failed</title></head><body style="font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#fff5f5;"><div style="text-align:center;padding:32px;background:white;border-radius:12px;box-shadow:0 4px 12px rgba(0,0,0,0.08);max-width:440px;"><h3 style="color:#dc2626;margin-top:0;">CSRF Validation Failed</h3><p style="color:#4b5563;font-size:14px;">Invalid or unrecognized OAuth state parameter. Request rejected to protect against login CSRF.</p></div></body></html>`);
              return;
            }

            const stateExp = validOAuthStates.get(state) || 0;
            // Delete immediately to prevent replay attacks
            validOAuthStates.delete(state);

            if (Date.now() > stateExp) {
              if (wantsJson) {
                res.statusCode = 401;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({
                  success: false,
                  error: 'expired_state',
                  message: 'OAuth state parameter has expired. Please initiate sign-in again.'
                }));
                return;
              }
              res.statusCode = 401;
              res.setHeader('Content-Type', 'text/html; charset=utf-8');
              res.end(`<!DOCTYPE html><html><head><title>Session Expired</title></head><body style="font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#fff5f5;"><div style="text-align:center;padding:32px;background:white;border-radius:12px;box-shadow:0 4px 12px rgba(0,0,0,0.08);max-width:440px;"><h3 style="color:#dc2626;margin-top:0;">Session Expired</h3><p style="color:#4b5563;font-size:14px;">OAuth state parameter has expired. Please initiate sign-in again.</p></div></body></html>`);
              return;
            }

            if (!code) {
              // No authorization code received
              if (wantsJson) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({
                  success: false,
                  error: 'missing_code',
                  message: 'No authorization code received from Google.'
                }));
                return;
              }

              res.setHeader('Content-Type', 'text/html; charset=utf-8');
              res.end(`<!DOCTYPE html>
<html>
<head><title>Google Authentication Error</title></head>
<body style="font-family: system-ui, sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; background: #fff5f5;">
  <div style="text-align: center; padding: 32px; background: white; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.08); max-width: 420px;">
    <h3 style="color: #dc2626; margin-top: 0;">Authentication Error</h3>
    <p style="color: #4b5563; font-size: 14px;">No authorization code received from Google.</p>
    <script>
      if (window.opener) {
        window.opener.postMessage({ type: 'OAUTH_AUTH_ERROR', message: 'No authorization code received from Google.' }, '*');
        setTimeout(() => window.close(), 1500);
      } else {
        setTimeout(() => { window.location.href = '/pages/admin.html?oauth=error'; }, 1500);
      }
    </script>
  </div>
</body>
</html>`);
              return;
            }

            // Real Google token exchange
            let googleUser: any = null;
            let exchangeError: string | null = null;
            const clientId = process.env.GOOGLE_CLIENT_ID || process.env.CLIENT_ID || DEFAULT_GOOGLE_CLIENT_ID;
            const clientSecret = process.env.GOOGLE_CLIENT_SECRET || process.env.CLIENT_SECRET || DEFAULT_GOOGLE_CLIENT_SECRET;
            const appUrl = process.env.APP_URL || '';
            const host = req.headers.host || 'localhost:3000';
            const proto = req.headers['x-forwarded-proto'] || 'http';
            const defaultOrigin = `${proto}://${host}`;
            const origin = appUrl ? (appUrl.startsWith('http') ? appUrl : `https://${appUrl}`) : defaultOrigin;
            const redirectUri = `${origin}/auth/callback`;

            try {
              const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams({
                  code,
                  client_id: clientId,
                  client_secret: clientSecret,
                  redirect_uri: redirectUri,
                  grant_type: 'authorization_code'
                })
              });

              const rawTokenText = await tokenRes.text();
              let tokenData: any = {};
              try {
                tokenData = JSON.parse(rawTokenText);
              } catch (parseErr) {
                console.warn('[OAuth Callback] Token endpoint returned non-JSON:', rawTokenText.slice(0, 100));
              }

              if (tokenData?.access_token) {
                const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                  headers: { Authorization: `Bearer ${tokenData.access_token}` }
                });
                const rawUserText = await userRes.text();
                try {
                  googleUser = JSON.parse(rawUserText);
                } catch (uErr) {
                  console.warn('[OAuth Callback] Userinfo returned non-JSON:', rawUserText.slice(0, 100));
                }
              } else if (tokenData?.error) {
                exchangeError = tokenData.error_description || tokenData.error;
              }
            } catch (err: any) {
              console.error('[OAuth Callback] Token exchange exception caught:', err.message || err);
              exchangeError = err.message || 'Token exchange failed';
            }

            // Check if Google authentication failed or produced no user profile
            if (!googleUser || !googleUser.email) {
              if (wantsJson) {
                res.statusCode = 401;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({
                  success: false,
                  error: exchangeError || 'verification_failed',
                  message: 'Unable to verify Google credentials with Google servers.'
                }));
                return;
              }

              res.setHeader('Content-Type', 'text/html; charset=utf-8');
              res.end(`<!DOCTYPE html>
<html>
<head><title>Google Authentication Failed</title></head>
<body style="font-family: system-ui, sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; background: #fff5f5;">
  <div style="text-align: center; padding: 32px; background: white; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.08); max-width: 440px;">
    <h3 style="color: #dc2626; margin-top: 0;">Authentication Failed</h3>
    <p style="color: #4b5563; font-size: 14px;">Google token verification failed: ${exchangeError || 'Unable to authenticate with Google'}.</p>
    <script>
      if (window.opener) {
        window.opener.postMessage({ type: 'OAUTH_AUTH_ERROR', message: 'Google authentication failed.' }, '*');
        setTimeout(() => window.close(), 2000);
      } else {
        setTimeout(() => { window.location.href = '/pages/admin.html?oauth=error'; }, 2000);
      }
    </script>
  </div>
</body>
</html>`);
              return;
            }

            const authenticatedEmail = (googleUser.email || '').trim().toLowerCase();
            const isAuthorized = AUTHORIZED_SUPERADMIN_EMAILS.includes(authenticatedEmail);

            // STRICT ACCESS CONTROL: If the authenticated Google email is NOT an authorized administrator, reject immediately!
            if (!isAuthorized) {
              if (wantsJson) {
                res.statusCode = 403;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({
                  success: false,
                  unauthorized: true,
                  email: authenticatedEmail,
                  message: `Access Denied: Google account "${authenticatedEmail}" is not authorized for Super Admin access.`
                }));
                return;
              }

              res.setHeader('Content-Type', 'text/html; charset=utf-8');
              res.end(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Access Denied - Unauthorized Google Account</title>
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; background: #fff5f5; }
    .card { text-align: center; padding: 36px 28px; background: white; border-radius: 18px; box-shadow: 0 10px 30px rgba(0,0,0,0.1); max-width: 460px; width: 90%; }
    .icon { font-size: 48px; line-height: 1; margin-bottom: 12px; }
    h3 { margin: 0 0 12px; color: #dc2626; font-size: 20px; font-weight: 700; }
    p { margin: 0 0 16px; color: #4b5563; font-size: 14px; line-height: 1.6; }
    .badge { background: #fee2e2; color: #991b1b; padding: 6px 12px; border-radius: 8px; font-family: monospace; font-size: 13px; font-weight: 600; display: inline-block; margin-bottom: 16px; word-break: break-all; }
    .notice { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; font-size: 12px; color: #64748b; text-align: left; margin-bottom: 20px; }
    .btn { background: #dc2626; color: white; border: none; padding: 10px 24px; border-radius: 8px; font-weight: 600; cursor: pointer; font-size: 14px; }
  </style>
</head>
<body>
  <div class="card">
    <div class="icon">&#128683;</div>
    <h3>Access Denied</h3>
    <p>The Google account you signed in with is <strong>not authorized</strong> to access this administrative portal:</p>
    <div class="badge">${authenticatedEmail}</div>
    <div class="notice">
      <strong>Authorized Super Admin Accounts:</strong><br>
      &bull; colourgraphiczdesigner@gmail.com<br>
      &bull; srimahavishnutraders56@gmail.com<br><br>
      Please sign in with an authorized administrator account to continue.
    </div>
    <button class="btn" onclick="window.close()">Close Window</button>
  </div>
  <script>
    try {
      localStorage.removeItem('smcg_admin_session');
      localStorage.removeItem('sm_admin_user');
      sessionStorage.removeItem('smcg_admin_session');
    } catch(e){}
    if (window.opener) {
      window.opener.postMessage({
        type: 'OAUTH_AUTH_ERROR',
        unauthorized: true,
        email: '${authenticatedEmail}',
        message: 'Access Denied: Google account "${authenticatedEmail}" is not authorized.'
      }, '*');
      setTimeout(() => window.close(), 3500);
    } else {
      setTimeout(() => {
        window.location.href = '/pages/admin.html?oauth=unauthorized&email=' + encodeURIComponent('${authenticatedEmail}');
      }, 3000);
    }
  </script>
</body>
</html>`);
              return;
            }

            // ONLY REACHED IF THE USER AUTHENTICATED AND IS AN AUTHORIZED SUPER ADMIN!
            const sid = crypto.randomBytes(24).toString('hex');
            const exp = Date.now() + 86400000; // 24 hours
            const sessionPayload = {
              sid,
              id: googleUser.sub || 'google_super_admin_' + Date.now(),
              email: authenticatedEmail,
              name: googleUser.name || 'Colour Graphicz',
              role: 'Super Admin',
              provider: 'google',
              iat: Date.now(),
              exp
            };
            const sessionToken = createSessionToken(sessionPayload);
            activeSessions.set(sid, {
              user: sessionPayload,
              createdAt: Date.now(),
              exp
            });

            const verifiedAdminSession = {
              id: sessionPayload.id,
              email: authenticatedEmail,
              username: googleUser.name || 'Colour Graphicz',
              name: googleUser.name || 'Colour Graphicz',
              role: 'Super Admin',
              provider: 'google',
              auth_method: 'Google Gmail Authentication (OAuth 2.0)',
              email_verified: true,
              picture: googleUser.picture || null,
              loginAt: new Date().toISOString()
            };

            res.setHeader('Set-Cookie', `smcg_admin_token=${sessionToken}; Path=/; SameSite=None; Secure; Max-Age=86400`);

            if (wantsJson) {
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({
                success: true,
                token: sessionToken,
                user: verifiedAdminSession,
                redirectUri: '/pages/admin.html?oauth=success'
              }));
              return;
            }

            // Render structured HTML bridge for authorized Super Admin
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.end(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Sri Mahavishnu Colour Graphicz - Google Auth Verified</title>
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; background: #f8fafc; }
    .card { text-align: center; padding: 36px 28px; background: white; border-radius: 18px; box-shadow: 0 10px 30px -5px rgba(0,0,0,0.1); max-width: 440px; width: 90%; }
    .spinner { border: 3px solid #e2e8f0; border-top: 3px solid #0284c7; border-radius: 50%; width: 40px; height: 40px; animation: spin 0.8s linear infinite; margin: 0 auto 16px; }
    @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
    h3 { margin: 0 0 8px; color: #0f172a; font-size: 18px; font-weight: 700; }
    p { margin: 0; color: #64748b; font-size: 13px; line-height: 1.5; }
  </style>
</head>
<body>
  <div class="card">
    <div class="spinner"></div>
    <h3>Google Authentication Verified</h3>
    <p>Welcome Super Admin (${authenticatedEmail}). Unlocking dashboard...</p>
  </div>
  <script>
    (function() {
      try {
        const sessionUser = ${JSON.stringify(verifiedAdminSession)};
        const sessionToken = ${JSON.stringify(sessionToken)};
        localStorage.setItem('smcg_admin_token', sessionToken);
        sessionStorage.setItem('smcg_admin_token', sessionToken);
        localStorage.setItem('smcg_admin_session', JSON.stringify(sessionUser));
        localStorage.setItem('sm_admin_user', JSON.stringify(sessionUser));
        sessionStorage.setItem('smcg_admin_session', JSON.stringify(sessionUser));

        if (window.opener && !window.opener.closed) {
          try {
            window.opener.postMessage({ type: 'OAUTH_AUTH_SUCCESS', payload: { user: sessionUser, token: sessionToken } }, '*');
            setTimeout(function() { window.close(); }, 600);
            return;
          } catch (postErr) {
            console.warn('[OAuth Bridge] postMessage notice:', postErr);
          }
        }
        setTimeout(function() { window.location.href = '/pages/admin.html?oauth=success'; }, 600);
      } catch (err) {
        window.location.href = '/pages/admin.html?oauth=error';
      }
    })();
  </script>
</body>
</html>`);
          } catch (callbackErr: any) {
            console.error('[OAuth Callback] Global handler error:', callbackErr);
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              success: false,
              error: callbackErr.message || 'Internal callback error',
              message: 'Failed to process Google OAuth callback'
            }));
          }
          return;
        }

        // 18. POST or GET /api/auth/google/verify - Verifies Google ID token with Google's servers
        if (req.url?.startsWith('/api/auth/google/verify')) {
          if (req.method === 'GET') {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ status: 'ok', endpoint: '/api/auth/google/verify' }));
            return;
          }
          let body = '';
          req.on('data', chunk => { body += chunk; });
          req.on('end', async () => {
            try {
              const { idToken } = JSON.parse(body || '{}');

              if (!idToken) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({
                  success: false,
                  message: 'Google ID Token is required to securely verify authentication.'
                }));
                return;
              }

              // Verify the token with Google tokeninfo endpoint
              const tokenInfoRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
              if (!tokenInfoRes.ok) {
                res.statusCode = 401;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({
                  success: false,
                  message: 'Invalid or expired Google Authentication token.'
                }));
                return;
              }

              const tokenInfo = await tokenInfoRes.json();
              const verifiedEmail = (tokenInfo.email || '').trim().toLowerCase();
              const isEmailVerified = tokenInfo.email_verified === 'true' || tokenInfo.email_verified === true;

              // Validate audience against configured Google Client ID to prevent cross-client token injection
              const expectedClientId = (process.env.GOOGLE_CLIENT_ID || process.env.CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || DEFAULT_GOOGLE_CLIENT_ID || '').trim();
              if (expectedClientId && tokenInfo.aud !== expectedClientId) {
                res.statusCode = 401;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({
                  success: false,
                  message: 'Google ID token audience mismatch. Token was not issued for this application.'
                }));
                return;
              }

              // Validate issuer
              if (tokenInfo.iss && tokenInfo.iss !== 'accounts.google.com' && tokenInfo.iss !== 'https://accounts.google.com') {
                res.statusCode = 401;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({
                  success: false,
                  message: 'Google ID token issuer is invalid.'
                }));
                return;
              }

              // Validate expiration
              if (tokenInfo.exp && Number(tokenInfo.exp) * 1000 < Date.now()) {
                res.statusCode = 401;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({
                  success: false,
                  message: 'Google ID token has expired.'
                }));
                return;
              }

              if (!isEmailVerified) {
                res.statusCode = 401;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({
                  success: false,
                  message: 'Google email address is not verified by Google.'
                }));
                return;
              }

              const isAuthorized = AUTHORIZED_SUPERADMIN_EMAILS.includes(verifiedEmail);
              if (!isAuthorized) {
                res.statusCode = 403;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({
                  success: false,
                  unauthorized: true,
                  email: verifiedEmail,
                  message: `Access Denied: The Google account "${verifiedEmail}" is not authorized for Super Admin access. Only registered administrators can log in.`
                }));
                return;
              }

              // Also ensure Supabase Super Admin profile is verified
              const adminClient = getSupabaseAdmin();
              if (adminClient) {
                try {
                  const { data: { users } } = await adminClient.auth.admin.listUsers();
                  const superAdmin = (users as any[]).find((u: any) => u.email === verifiedEmail);
                  if (superAdmin && !superAdmin.email_confirmed_at) {
                    await adminClient.auth.admin.updateUserById(superAdmin.id, {
                      email_confirm: true,
                      user_metadata: {
                        ...superAdmin.user_metadata,
                        email_verified: true,
                        google_linked: true,
                        google_picture: tokenInfo.picture || ''
                      }
                    });
                  }
                } catch (supaErr) {
                  console.warn('[Google Auth Sync] Supabase sync note:', supaErr);
                }
              }

              const sid = crypto.randomBytes(24).toString('hex');
              const exp = Date.now() + 86400000;
              const sessionPayload = {
                sid,
                id: tokenInfo.sub || 'google_super_admin_' + Date.now(),
                email: verifiedEmail,
                name: tokenInfo.name || 'Colour Graphicz',
                role: 'Super Admin',
                provider: 'google',
                iat: Date.now(),
                exp
              };
              const sessionToken = createSessionToken(sessionPayload);
              activeSessions.set(sid, {
                user: sessionPayload,
                createdAt: Date.now(),
                exp
              });

              const superAdminSession = {
                id: sessionPayload.id,
                email: verifiedEmail,
                username: tokenInfo.name || 'Colour Graphicz',
                name: tokenInfo.name || 'Colour Graphicz',
                role: 'Super Admin',
                provider: 'google',
                auth_method: 'Google Gmail Authentication (OAuth 2.0)',
                email_verified: true,
                picture: tokenInfo.picture || null,
                loginAt: new Date().toISOString()
              };

              res.setHeader('Set-Cookie', `smcg_admin_token=${sessionToken}; Path=/; SameSite=None; Secure; Max-Age=86400`);
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({
                success: true,
                token: sessionToken,
                user: superAdminSession,
                message: `Google Authentication verified for Super Admin (${verifiedEmail})!`
              }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: false, message: err.message }));
            }
          });
          return;
        }

        // 19. POST /api/auth/google/direct-auth - Permanently disabled for security
        if (req.url?.startsWith('/api/auth/google/direct-auth')) {
          res.statusCode = 403;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            success: false,
            message: 'Direct authentication without Google login credentials has been permanently disabled for security. Genuine Google authentication is strictly required.'
          }));
          return;
        }

        // Safety Catch: Any unhandled /api/ route returns JSON 404, NEVER HTML
        res.statusCode = 404;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ success: false, error: 'API endpoint not found: ' + req.url }));
        return;
      } catch (err: any) {
        console.error('[API Error]', err);
        if (!res.headersSent) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: false, error: 'Internal server error: ' + (err?.message || 'Unknown error') }));
        }
      }
    });
  }
};
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), sheetsBackendPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    optimizeDeps: {
      exclude: ['@tailwindcss/vite', '@vitejs/plugin-react'],
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
      fs: {
        deny: ['data/**', 'vite.config.ts', '.env*', 'google-apps-script-backend.js'],
      },
    },
    build: {
      rollupOptions: {
        input: {
          main: path.resolve(__dirname, 'index.html'),
          about: path.resolve(__dirname, 'pages/about.html'),
          admin: path.resolve(__dirname, 'pages/admin.html'),
          allCategories: path.resolve(__dirname, 'pages/all-categories.html'),
          contact: path.resolve(__dirname, 'pages/contact.html'),
          gallery: path.resolve(__dirname, 'pages/gallery.html'),
          invoice: path.resolve(__dirname, 'pages/invoice.html'),
          portfolio: path.resolve(__dirname, 'pages/portfolio.html'),
          products: path.resolve(__dirname, 'pages/products.html'),
          quotation: path.resolve(__dirname, 'pages/quotation.html'),
          services: path.resolve(__dirname, 'pages/services.html'),
        },
      },
    },
  };
});
