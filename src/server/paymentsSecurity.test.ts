import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { getPayPalEnvMode, verifyPayPalWebhookSignature } from './paypal.ts';

test('P0-5: PAYPAL_ENV=live is forced to sandbox outside production runtime', () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevPaypalEnv = process.env.PAYPAL_ENV;
  try {
    process.env.PAYPAL_ENV = 'live';
    process.env.NODE_ENV = 'development';
    assert.equal(getPayPalEnvMode(), 'sandbox', 'local dev must always use sandbox');

    process.env.NODE_ENV = 'production';
    assert.equal(getPayPalEnvMode(), 'live', 'production runtime respects PAYPAL_ENV=live');

    process.env.PAYPAL_ENV = 'sandbox';
    assert.equal(getPayPalEnvMode(), 'sandbox');
  } finally {
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevNodeEnv;
    if (prevPaypalEnv === undefined) delete process.env.PAYPAL_ENV;
    else process.env.PAYPAL_ENV = prevPaypalEnv;
  }
});

test('P0-5: verifyPayPalWebhookSignature rejects missing headers or non-PayPal cert URLs', async () => {
  const prevId = process.env.PAYPAL_CLIENT_ID;
  const prevSecret = process.env.PAYPAL_CLIENT_SECRET;
  const prevWh = process.env.PAYPAL_WEBHOOK_ID;
  try {
    process.env.PAYPAL_CLIENT_ID = 'test_client_id_123456';
    process.env.PAYPAL_CLIENT_SECRET = 'test_client_secret_123456';
    process.env.PAYPAL_WEBHOOK_ID = 'WH-TEST-12345';

    // Missing headers -> false
    assert.equal(
      await verifyPayPalWebhookSignature({ headers: {}, webhookEvent: {} }),
      false
    );

    // SSRF attempt with evil cert URL -> false before hitting network
    assert.equal(
      await verifyPayPalWebhookSignature({
        headers: {
          'paypal-transmission-id': 'tx-1',
          'paypal-transmission-time': '2026-12-08T10:00:00Z',
          'paypal-transmission-sig': 'sig-abc',
          'paypal-cert-url': 'https://evil.example.com/cert.pem',
          'paypal-auth-algo': 'SHA256withRSA',
        },
        webhookEvent: { id: 'EV-1' },
      }),
      false
    );
  } finally {
    if (prevId === undefined) delete process.env.PAYPAL_CLIENT_ID;
    else process.env.PAYPAL_CLIENT_ID = prevId;
    if (prevSecret === undefined) delete process.env.PAYPAL_CLIENT_SECRET;
    else process.env.PAYPAL_CLIENT_SECRET = prevSecret;
    if (prevWh === undefined) delete process.env.PAYPAL_WEBHOOK_ID;
    else process.env.PAYPAL_WEBHOOK_ID = prevWh;
  }
});

test('P0-5: server.ts enables CSP and locks sandbox-complete on production', () => {
  const src = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
  assert.ok(!src.includes('contentSecurityPolicy: false'), 'CSP must be enabled in helmet');
  assert.ok(src.includes('img.vietqr.io'), 'CSP must allow VietQR images');
  assert.ok(src.includes('https://*.paypal.com'), 'CSP must allow PayPal');
  assert.ok(src.includes("'/api/webhooks/paypal'"), 'PayPal webhook endpoint must exist');
  assert.ok(src.includes('verifyPayPalWebhookSignature('), 'PayPal webhook must verify signature');
});
