// Fails when the built extension could reach the network, run generated code,
// or ask for more than the documented permissions.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const DIST = 'dist';
const FORBIDDEN = {
  fetch: /\bfetch\s*\(/,
  XMLHttpRequest: /\bXMLHttpRequest\b/,
  WebSocket: /\bWebSocket\b/,
  EventSource: /\bEventSource\b/,
  sendBeacon: /\bsendBeacon\b/,
  WebRTC: /\bRTCPeerConnection\b/,
  eval: /\beval\s*\(/,
  'Function constructor': /\bnew\s+Function\b/,
  'remote script or style': /<(?:script|link)[^>]+https?:|@import\s+(?:url\()?["']?https?:|url\(["']?https?:/,
};
const EXPECTED_MANIFEST = {
  permissions: ['scripting'],
  host_permissions: ['https://web.whatsapp.com/*'],
  content_security_policy: { extension_pages: "script-src 'self'; object-src 'self'; connect-src 'none';" },
};

const problems = [];
const files = readdirSync(DIST, { recursive: true }).filter((file) => /\.(js|html|css)$/.test(file));
if (files.length === 0) problems.push('dist is empty: run "npm run build" first');

for (const file of files) {
  const source = readFileSync(join(DIST, file), 'utf8');
  for (const [name, pattern] of Object.entries(FORBIDDEN)) {
    const at = source.search(pattern);
    if (at >= 0) problems.push(`${file}: ${name} near "${source.slice(Math.max(0, at - 40), at + 40)}"`);
  }
}

const manifest = JSON.parse(readFileSync(join(DIST, 'manifest.json'), 'utf8'));
for (const [key, expected] of Object.entries(EXPECTED_MANIFEST)) {
  if (JSON.stringify(manifest[key]) !== JSON.stringify(expected)) problems.push(`manifest.json: unexpected ${key}`);
}
for (const key of ['optional_permissions', 'optional_host_permissions', 'externally_connectable', 'content_scripts', 'background']) {
  if (key in manifest) problems.push(`manifest.json: unexpected ${key}`);
}

if (problems.length > 0) {
  console.error(`Bundle audit failed:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`Bundle audit passed (${files.length} files)`);
