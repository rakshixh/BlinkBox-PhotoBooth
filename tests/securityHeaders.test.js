import assert from 'node:assert/strict';
import test from 'node:test';
import { getSecurityHeaders } from '../securityHeaders.mjs';

test('real builds only allow connections to their own site', () => {
  const headers = new Map(getSecurityHeaders(true).map(({ key, value }) => [key, value]));
  const policy = headers.get('Content-Security-Policy');
  assert.match(policy, /connect-src 'self' blob:(;|$)/);
  assert.match(policy, /form-action 'none'/);
  assert.match(policy, /frame-ancestors 'none'/);
  assert.doesNotMatch(policy, /https?:|\*|unsafe-eval/);
  assert.match(headers.get('Permissions-Policy'), /microphone=\(\)/);
});
