#!/usr/bin/env node

/**
 * Simple CORS Proxy for Odoo
 * This proxy adds CORS headers to Odoo responses, allowing browser access from localhost:5173
 * 
 * Usage:
 *   node cors-proxy.js
 * 
 * Then update your Odoo URL in the app to: http://localhost:8070
 */

import http from 'http';
import httpProxy from 'http-proxy';

const ODOO_URL = 'http://localhost:8069';
const PROXY_PORT = 8070;

// Create a proxy server
const proxy = httpProxy.createProxyServer({
  target: ODOO_URL,
  changeOrigin: true,
  preserveHeaderKeyCase: true,
  followRedirects: true
});

// Add CORS headers to all responses
proxy.on('proxyRes', (proxyRes, req, res) => {
  // When credentials: 'include' is used, we MUST specify the exact origin (not *)
  const origin = req.headers.origin || 'http://localhost:5173';
  proxyRes.headers['Access-Control-Allow-Origin'] = origin;
  proxyRes.headers['Access-Control-Allow-Methods'] = 'GET, POST, PUT, DELETE, OPTIONS';
  proxyRes.headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization, Cookie, X-Requested-With, api-key';
  proxyRes.headers['Access-Control-Allow-Credentials'] = 'true';
  proxyRes.headers['Access-Control-Expose-Headers'] = 'Set-Cookie';
  proxyRes.headers['Vary'] = 'Origin'; // Important for caching
});

// Handle errors
proxy.on('error', (err, req, res) => {
  console.error('❌ Proxy error:', err.message);
  res.writeHead(500, {
    'Content-Type': 'text/plain',
    'Access-Control-Allow-Origin': '*'
  });
  res.end('Proxy error: ' + err.message);
});

// Create server
const server = http.createServer((req, res) => {
  // Handle preflight OPTIONS requests
  if (req.method === 'OPTIONS') {
    const origin = req.headers.origin || 'http://localhost:5173';
    res.writeHead(200, {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, Cookie, X-Requested-With, api-key',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Max-Age': '86400',
      'Vary': 'Origin'
    });
    res.end();
    return;
  }

  console.log(`📡 ${req.method} ${req.url}`);
  proxy.web(req, res);
});

server.listen(PROXY_PORT, () => {
  console.log('🚀 CORS Proxy Server Started');
  console.log(`   Listening on: http://localhost:${PROXY_PORT}`);
  console.log(`   Proxying to:  ${ODOO_URL}`);
  console.log('');
  console.log('✅ CORS headers will be automatically added to all Odoo responses');
  console.log('');
  console.log('📝 Update your app settings:');
  console.log(`   Odoo URL: http://localhost:${PROXY_PORT}`);
  console.log('');
  console.log('Press Ctrl+C to stop');
});
