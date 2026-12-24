import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

const source = new URL('../src/', import.meta.url);
const files = readdirSync(source, { recursive: true })
  .map(String)
  .filter((file) => /\.jsx?$/.test(file));

test('the app has no way to send a photo anywhere', () => {
  const senders = /XMLHttpRequest|sendBeacon|WebSocket|EventSource|FormData|method:\s*['"]POST/;
  for (const file of files) {
    const code = readFileSync(new URL(file.replaceAll('\\', '/'), source), 'utf8');
    assert.doesNotMatch(code, senders, file);
    assert.doesNotMatch(code, /['"]use server['"]/, file);
    // The photo decoder reads local blob URLs. Nothing else may fetch.
    if (/\bfetch\(/.test(code)) assert.match(file, /looks[\\/]photo\.js$/);
  }
  assert.ok(files.length > 20);
  assert.ok(!files.some((file) => /route\.js$/.test(file)), 'server routes are not allowed');
});
