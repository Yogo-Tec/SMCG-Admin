import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import fs from 'fs';
import { defineConfig, type Plugin } from 'vite';

function sheetsBackendPlugin(): Plugin {
  return {
    name: 'sheets-backend-plugin',
    configureServer(server) {
      // 1. GET /api/sheets-config
      server.middlewares.use(async (req, res, next) => {
        if (req.url?.startsWith('/api/sheets-config')) {
          const configPath = path.resolve(process.cwd(), 'data/sheets-config.json');
          const pubConfigPath = path.resolve(process.cwd(), 'public/config/sheets-config.json');

          if (req.method === 'GET') {
            try {
              let content = { appsScriptUrl: '', sheetUrl: '', driveFolderId: '1zIQsMQvEssVUEeogtimdijxvn41d7tCD' };
              if (fs.existsSync(configPath)) {
                content = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
              } else if (fs.existsSync(pubConfigPath)) {
                content = JSON.parse(fs.readFileSync(pubConfigPath, 'utf-8'));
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
            let body = '';
            req.on('data', chunk => { body += chunk; });
            req.on('end', () => {
              try {
                const parsed = JSON.parse(body || '{}');
                const dataDir = path.resolve(process.cwd(), 'data');
                const pubDir = path.resolve(process.cwd(), 'public/config');
                if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
                if (!fs.existsSync(pubDir)) fs.mkdirSync(pubDir, { recursive: true });

                const cfg = {
                  appsScriptUrl: parsed.appsScriptUrl || '',
                  sheetUrl: parsed.sheetUrl || '',
                  driveFolderId: parsed.driveFolderId || '1zIQsMQvEssVUEeogtimdijxvn41d7tCD'
                };

                fs.writeFileSync(configPath, JSON.stringify(cfg, null, 2));
                fs.writeFileSync(pubConfigPath, JSON.stringify(cfg, null, 2));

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

            // If appsScriptUrl exists, fetch from Apps Script and merge
            if (appsScriptUrl) {
              try {
                const scriptRes = await fetch(`${appsScriptUrl}?action=get_orders`, {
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

              // Forward status to Apps Script
              const configPath = path.resolve(process.cwd(), 'data/sheets-config.json');
              if (fs.existsSync(configPath)) {
                try {
                  const cfg = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
                  if (cfg.appsScriptUrl) {
                    fetch(cfg.appsScriptUrl, {
                      method: 'POST',
                      headers: { 'Content-Type': 'text/plain' },
                      body: JSON.stringify({ action: 'update_order_status', order_id, status })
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
              const configPath = path.resolve(process.cwd(), 'data/sheets-config.json');
              let appsScriptUrl = '';
              if (fs.existsSync(configPath)) {
                try {
                  const cfg = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
                  appsScriptUrl = cfg.appsScriptUrl || '';
                } catch (_) {}
              }

              // Also check if payload passed specific url
              if (orderRecord.appsScriptUrl) {
                appsScriptUrl = orderRecord.appsScriptUrl;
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

              if (appsScriptUrl && !orderRecord.skipAppsScriptForward && !isDuplicateForward) {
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
                  if (cfg.appsScriptUrl) {
                    fetch(cfg.appsScriptUrl, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ action: 'update_stock', product_id, stock })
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
                if (appsScriptUrl) {
                  try {
                    fetch(appsScriptUrl, {
                      method: 'POST',
                      headers: { 'Content-Type': 'text/plain' },
                      body: JSON.stringify({ action: 'save_supplier', supplier: newSupplier })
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
                if (appsScriptUrl) {
                  try {
                    fetch(appsScriptUrl, {
                      method: 'POST',
                      headers: { 'Content-Type': 'text/plain' },
                      body: JSON.stringify({ action: 'save_bill_settings', settings: currentSettings })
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

        next();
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
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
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
