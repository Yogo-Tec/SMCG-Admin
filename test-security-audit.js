// test-security-audit.js
// Automated verification suite for Security & Architectural Fixes
const http = require('http');

const BASE_URL = 'http://localhost:3000';

function request(method, path, headers = {}, body = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE_URL);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method: method,
      headers: {
        'Content-Type': 'application/json',
        ...headers
      }
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        let json = null;
        try { json = JSON.parse(data); } catch (_) {}
        resolve({
          status: res.statusCode,
          headers: res.headers,
          data: json || data
        });
      });
    });

    req.on('error', reject);
    if (body) {
      req.write(typeof body === 'string' ? body : JSON.stringify(body));
    }
    req.end();
  });
}

let testResults = [];
function recordTest(name, passed, details) {
  testResults.push({ name, passed, details });
  console.log(`${passed ? '✅ PASS' : '❌ FAIL'}: ${name} - ${details}`);
}

async function runSuite() {
  console.log('=== STARTING SECURITY & WORKFLOW VERIFICATION SUITE ===\n');

  // Test 1: Unauthenticated GET on protected endpoints
  const protectedGetEndpoints = [
    '/api/orders',
    '/api/inventory',
    '/api/customers',
    '/api/suppliers',
    '/api/bill-settings',
    '/api/purchases',
    '/api/agents',
    '/api/sales',
    '/api/sync-all-to-sheets',
    '/api/check-sections-link',
    '/api/sheets-config'
  ];

  for (const ep of protectedGetEndpoints) {
    const res = await request('GET', ep);
    const pass = res.status === 401;
    recordTest(`Unauthenticated GET ${ep}`, pass, `Expected 401, got ${res.status}`);
  }

  // Test 2: Bypasses with forged Referer / Origin / Host / Static bypass keys
  const bypassHeaders = [
    { 'Referer': 'http://localhost:3000/pages/orders-dashboard.html' },
    { 'Origin': 'http://localhost:3000' },
    { 'Host': 'localhost:3000' },
    { 'x-admin-key': 'admin' },
    { 'Authorization': 'Bearer smcg_admin_local_secure_bypass_key_2026' },
    { 'Authorization': 'Bearer admin_authorized_preview_session_2026' }
  ];

  for (const [idx, headerObj] of bypassHeaders.entries()) {
    const res = await request('GET', '/api/orders', headerObj);
    const pass = res.status === 401;
    recordTest(`Bypass Attempt #${idx + 1} with ${JSON.stringify(headerObj)}`, pass, `Expected 401, got ${res.status}`);
  }

  // Test 3: Unauthenticated POST / PUT / DELETE requests
  const postEndpoints = [
    { method: 'POST', ep: '/api/orders', body: { order_id: 'HACK-1' } },
    { method: 'PUT', ep: '/api/orders', body: { order_id: 'HACK-1', status: 'DELIVERED' } },
    { method: 'DELETE', ep: '/api/orders?id=HACK-1', body: null },
    { method: 'POST', ep: '/api/update-order-status', body: { order_id: 'ORD-1', status: 'DELIVERED' } },
    { method: 'POST', ep: '/api/delete-order', body: { order_id: 'ORD-1' } },
    { method: 'POST', ep: '/api/update-stock', body: { product_id: 'PROD-1', stock: 999 } },
    { method: 'POST', ep: '/api/customers', body: { name: 'Fake' } },
    { method: 'POST', ep: '/api/suppliers', body: { supplier_name: 'Fake' } },
    { method: 'POST', ep: '/api/bill-settings', body: { gstin: 'FAKE' } },
    { method: 'POST', ep: '/api/purchases', body: { supplier_name: 'Fake', amount: 100 } },
    { method: 'POST', ep: '/api/agents', body: { name: 'Fake' } },
    { method: 'POST', ep: '/api/products', body: { product_id: 'P-FAKE' } },
    { method: 'POST', ep: '/api/categories', body: { category_id: 'C-FAKE' } },
    { method: 'POST', ep: '/api/sync-all-to-sheets', body: {} },
    { method: 'POST', ep: '/api/scan-and-import-sheets', body: {} }
  ];

  for (const testReq of postEndpoints) {
    const res = await request(testReq.method, testReq.ep, {}, testReq.body);
    const pass = res.status === 401;
    recordTest(`Unauthenticated ${testReq.method} ${testReq.ep}`, pass, `Expected 401, got ${res.status}`);
  }

  // Test 4: Invalid and expired session tokens
  const resInvalidToken = await request('GET', '/api/orders', { 'Authorization': 'Bearer invalid.bogus.signature' });
  recordTest('Invalid Session Token rejected', resInvalidToken.status === 401, `Status: ${resInvalidToken.status}`);

  // Test 5: Login verification with valid Super Admin vs unauthorized email
  const resBadLogin = await request('POST', '/api/auth/login', {}, {
    email: 'unauthorized_hacker@example.com',
    password: 'any_password'
  });
  recordTest('Unauthorized email login rejected', resBadLogin.status === 401 || resBadLogin.status === 403, `Status: ${resBadLogin.status}`);

  // Super Admin login
  const resAdminLogin = await request('POST', '/api/auth/login', {}, {
    email: 'colourgraphiczdesigner@gmail.com',
    password: '1234'
  });
  const adminLoggedIn = resAdminLogin.status === 200 && resAdminLogin.data.success && resAdminLogin.data.token;
  recordTest('Super Admin login with verified credentials', adminLoggedIn, `Status: ${resAdminLogin.status}, token received: ${!!resAdminLogin.data?.token}`);
  const adminToken = resAdminLogin.data?.token;

  // Test 6: Authorized Super Admin access to protected endpoints
  if (adminToken) {
    const resAuthOrders = await request('GET', '/api/orders', { 'Authorization': `Bearer ${adminToken}` });
    recordTest('Authorized Super Admin GET /api/orders', resAuthOrders.status === 200, `Status: ${resAuthOrders.status}, orders: ${resAuthOrders.data?.data?.length}`);

    const resAuthSales = await request('GET', '/api/sales', { 'Authorization': `Bearer ${adminToken}` });
    recordTest('Authorized Super Admin GET /api/sales', resAuthSales.status === 200, `Status: ${resAuthSales.status}, revenue: ${resAuthSales.data?.summary?.gross_revenue}`);

    const resAuthSuppliers = await request('GET', '/api/suppliers', { 'Authorization': `Bearer ${adminToken}` });
    recordTest('Authorized Super Admin GET /api/suppliers', resAuthSuppliers.status === 200, `Status: ${resAuthSuppliers.status}`);
  }

  // Test 7: Staff Role-based Access Control (e.g., Production Manager)
  const resProdLogin = await request('POST', '/api/auth/login', {}, {
    email: 'production@colourgraphicz.com',
    password: '2026'
  });
  const prodLoggedIn = resProdLogin.status === 200 && resProdLogin.data?.token;
  recordTest('Staff (Production Manager) login', prodLoggedIn, `Status: ${resProdLogin.status}, role: ${resProdLogin.data?.user?.role}`);
  const prodToken = resProdLogin.data?.token;

  if (prodToken) {
    // Allowed: Inventory stock view
    const resProdInv = await request('GET', '/api/inventory', { 'Authorization': `Bearer ${prodToken}` });
    recordTest('Production Manager allowed GET /api/inventory', resProdInv.status === 200, `Status: ${resProdInv.status}`);

    // Forbidden (403): Suppliers directory (Super Admin only)
    const resProdSuppliers = await request('GET', '/api/suppliers', { 'Authorization': `Bearer ${prodToken}` });
    recordTest('Production Manager denied (403) GET /api/suppliers', resProdSuppliers.status === 403, `Expected 403, got ${resProdSuppliers.status}`);

    // Forbidden (403): Sales GST Register (Super Admin & Billing only)
    const resProdSales = await request('GET', '/api/sales', { 'Authorization': `Bearer ${prodToken}` });
    recordTest('Production Manager denied (403) GET /api/sales', resProdSales.status === 403, `Expected 403, got ${resProdSales.status}`);

    // Forbidden (403): Delete Order (Super Admin only)
    const resProdDelete = await request('POST', '/api/delete-order', { 'Authorization': `Bearer ${prodToken}` }, { order_id: 'NON_EXISTENT' });
    recordTest('Production Manager denied (403) POST /api/delete-order', resProdDelete.status === 403, `Expected 403, got ${resProdDelete.status}`);
  }

  // Test 8: Public Customer Checkout (/api/record-order)
  const resBadOrder = await request('POST', '/api/record-order', {}, {
    customer_name: 'A', // too short (< 2)
    phone: '123', // invalid phone (< 10)
    grand_total: 0 // invalid amount (<= 0)
  });
  recordTest('Public Checkout rejects malformed payload', resBadOrder.status === 400, `Expected 400, got ${resBadOrder.status}`);

  // Valid customer checkout placement
  const testOrderId = `TEST-AUDIT-${Date.now().toString().slice(-4)}`;
  const resGoodOrder = await request('POST', '/api/record-order', {}, {
    order_id: testOrderId,
    customer_name: 'Sivakasi Print Client',
    phone: '9876543210',
    address: 'Sivakasi Industrial Estate, TN',
    items_summary: 'Visiting Cards 1000 pcs',
    grand_total: 450,
    status: 'COMPLETED' // Attempt to forge status
  });
  const checkoutPassed = resGoodOrder.status === 200 && resGoodOrder.data?.success && resGoodOrder.data?.order?.status === 'NEW';
  recordTest('Public Customer Checkout succeeds and forces status to NEW', checkoutPassed,
    `Status: ${resGoodOrder.status}, order_id: ${resGoodOrder.data?.order?.order_id}, forced status: ${resGoodOrder.data?.order?.status}`);

  // Test 9: Purchases duplicate-request protection
  if (adminToken) {
    const testBillNo = `BILL-TEST-${Date.now().toString().slice(-4)}`;
    const purchasePayload = {
      supplier_name: 'ITC Paperboards Ltd',
      amount: 15400,
      bill_number: testBillNo,
      category: 'Paper Board 350 GSM'
    };

    // First purchase submission
    const resP1 = await request('POST', '/api/purchases', { 'Authorization': `Bearer ${adminToken}` }, purchasePayload);
    recordTest('First Purchase entry accepted', resP1.status === 200 && resP1.data?.success, `Status: ${resP1.status}`);

    // Duplicate purchase submission with same bill number and supplier
    const resP2 = await request('POST', '/api/purchases', { 'Authorization': `Bearer ${adminToken}` }, purchasePayload);
    recordTest('Duplicate Purchase entry rejected (409 Conflict)', resP2.status === 409, `Expected 409, got ${resP2.status}: ${resP2.data?.error}`);
  }

  // Test 10: Commission settlement validation and duplicate protection
  if (adminToken) {
    const resAgents = await request('GET', '/api/agents', { 'Authorization': `Bearer ${adminToken}` });
    const testAgent = resAgents.data?.data?.[0];
    if (testAgent) {
      const resOverSettle = await request('POST', '/api/agents', { 'Authorization': `Bearer ${adminToken}` }, {
        action: 'settle',
        agent_id: testAgent.agent_id,
        amount: 999999999, // exceeds balance due
        payment_mode: 'Cash'
      });
      recordTest('Commission settlement exceeding balance rejected', resOverSettle.status === 400, `Expected 400, got ${resOverSettle.status}: ${resOverSettle.data?.error}`);
    }
  }

  // Test 11: Concurrent updates with atomic locks
  if (adminToken) {
    const updatePromises = [];
    for (let i = 0; i < 5; i++) {
      updatePromises.push(
        request('POST', '/api/update-order-status', { 'Authorization': `Bearer ${adminToken}` }, {
          order_id: testOrderId,
          status: 'PRODUCTION'
        })
      );
    }
    const updateResults = await Promise.all(updatePromises);
    const allSucceeded = updateResults.every(r => r.status === 200);
    recordTest('5 concurrent order status updates safely handled without corruption', allSucceeded, `All 200: ${allSucceeded}`);
  }

  // Clean up test order using admin token
  if (adminToken) {
    await request('POST', '/api/delete-order', { 'Authorization': `Bearer ${adminToken}` }, { order_id: testOrderId });
  }

  console.log('\n=== SUITE SUMMARY ===');
  const passedCount = testResults.filter(t => t.passed).length;
  console.log(`Total tests: ${testResults.length} | Passed: ${passedCount} | Failed: ${testResults.length - passedCount}`);
}

runSuite().catch(console.error);
