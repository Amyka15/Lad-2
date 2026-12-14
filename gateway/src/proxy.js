const config = require('./config');
const PASS_THROUGH = ['content-type', 'accept', 'idempotency-key', 'x-simulate-payment'];

function proxyTo(route) {
  const base = config.services[route.service];
  return async (req, res) => {
    const target = new URL(route.upstreamPrefix + req.originalUrl.slice(route.prefix.length), base);
    if (!target.pathname.startsWith(route.upstreamPrefix)) return res.status(400).json({ error: 'BAD_PATH' });
    const headers = { 'x-request-id': req.id };
    for (const header of PASS_THROUGH) if (req.headers[header]) headers[header] = req.headers[header];
    if (req.user) {
      headers['x-user-id'] = req.user.sub;
      headers['x-user-role'] = req.user.role;
    }
    const hasBody = !['GET', 'HEAD', 'DELETE'].includes(req.method);
    req.upstream = route.service;
    try {
      const upstream = await fetch(target, {
        method: req.method,
        headers,
        body: hasBody ? JSON.stringify(req.body ?? {}) : undefined,
        signal: AbortSignal.timeout(config.upstreamTimeoutMs),
      });
      res.status(upstream.status);
      for (const header of ['content-type', 'idempotent-replayed']) {
        const value = upstream.headers.get(header);
        if (value) res.set(header, value);
      }
      res.send(Buffer.from(await upstream.arrayBuffer()));
    } catch (err) {
      res.status(err.name === 'TimeoutError' ? 504 : 503).json({
        error: err.name === 'TimeoutError' ? 'GATEWAY_TIMEOUT' : 'SERVICE_UNAVAILABLE',
        service: route.service,
      });
    }
  };
}
module.exports = { proxyTo };
