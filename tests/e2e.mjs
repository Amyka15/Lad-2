const base = process.env.GW_URL || 'http://localhost:8080';
let passed = 0;
let failed = 0;

async function request(path, options = {}) {
  const response = await fetch(base + path, options);
  const text = await response.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  return { status: response.status, body, headers: response.headers };
}
function check(name, condition, detail = '') {
  if (condition) { passed++; console.log(`PASS ${name}`); }
  else { failed++; console.log(`FAIL ${name}${detail ? ` - ${detail}` : ''}`); }
}

const login = async (username, password) => {
  const r = await request('/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username, password }) });
  return r.body?.accessToken;
};
const authHeaders = (token) => ({ authorization: `Bearer ${token}`, 'content-type': 'application/json' });

const healthz = await request('/healthz');
check('gateway liveness', healthz.status === 200);

const health = await request('/health');
check('gateway readiness', health.status === 200);
check('readiness reports cart', health.body?.services?.cart?.status === 'UP');
check('readiness reports order', health.body?.services?.order?.status === 'UP');

const products = await request('/api/products');
check('public product list', products.status === 200);
check('product list has data', Array.isArray(products.body?.data));
check('product list includes five sample products', products.body?.data?.length >= 5);
check('product search', (await request('/api/products?q=Mouse')).body?.data?.some((p) => p.name.includes('Mouse')));
check('product request id', products.headers.has('x-request-id'));
check('unknown route', (await request('/api/unknown')).status === 404);
check('path traversal blocked', (await request('/api/products/../internal/stock/release', { method: 'POST' })).status === 400);

check('cart without token rejected', (await request('/api/cart')).status === 401);
check('orders without token rejected', (await request('/api/orders')).status === 401);

const alice = await login('alice', 'alice123');
const admin = await login('admin', 'admin123');
check('alice login', Boolean(alice));
check('admin login', Boolean(admin));
check('normal user cannot create product', (await request('/api/products', { method: 'POST', headers: authHeaders(alice), body: JSON.stringify({ name: 'X', price: 1 }) })).status === 403);

const create = await request('/api/products', { method: 'POST', headers: authHeaders(admin), body: JSON.stringify({ name: 'E2E Product', price: 123, stock: 10 }) });
check('admin can create product', create.status === 201);
check('created product has id', Boolean(create.body?.id));

if (create.body?.id) {
  const invalid = await request('/api/products', { method: 'POST', headers: authHeaders(admin), body: JSON.stringify({ name: 'Bad', price: -1 }) });
  check('negative price rejected', invalid.status === 400);
  check('validation error format', invalid.body?.error === 'VALIDATION_ERROR');

  const deleteR = await request(`/api/products/${create.body.id}`, { method: 'DELETE', headers: authHeaders(admin) });
  check('admin can delete product', deleteR.status === 204);
}

const forgedCart = await request('/api/cart', { headers: { ...authHeaders(alice), 'x-user-id': 'u2' } });
check('forged user header ignored', forgedCart.status === 200);
check('alice identity from token', forgedCart.body?.userId === 'u1');

const addCart = await request('/api/cart/items', { method: 'POST', headers: { ...authHeaders(alice), 'content-type': 'application/json' }, body: JSON.stringify({ productId: 2, qty: 1 }) });
check('add to cart', addCart.status === 201);
const cart = await request('/api/cart', { headers: authHeaders(alice) });
check('cart enrichment', cart.status === 200 && cart.body?.items?.some((item) => item.name));

let rateLimited = false;
for (let i = 0; i < 12; i++) {
  const r = await request('/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'x', password: 'y' }) });
  if (r.status === 429) rateLimited = true;
}
check('login rate limit', rateLimited);

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
