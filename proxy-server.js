const express = require('express');
const httpProxy = require('http-proxy');
const path = require('path');

const app = express();
const PORT = 8080;
const BACKEND_URL = 'http://localhost:5001';

const proxy = httpProxy.createProxyServer({});

// Log all incoming requests
app.use((req, res, next) => {
  console.log('Incoming request:', req.method, req.url);
  next();
});

proxy.on('proxyReq', (proxyReq, req, res, options) => {
  console.log('Custom Proxying API request:', req.method, req.url);
});

proxy.on('error', (err, req, res) => {
  console.error('Custom Proxy Error:', err);
  res.writeHead(500, {
    'Content-Type': 'text/plain'
  });
  res.end('Something went wrong with the proxy.');
});

// Proxy API requests to the backend
app.use('/api', (req, res) => {
  console.log('Inside /api custom proxy middleware:', req.method, req.url);
  proxy.web(req, res, { target: BACKEND_URL });
});

// Serve static files from the 'public' directory
app.use(express.static('public'));

// Catch-all route for SPA
app.get('*', (req, res) => {
  res.sendFile(path.resolve(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Proxy server running on http://localhost:${PORT}`);
  console.log(`Proxying /api requests to ${BACKEND_URL}`);
});