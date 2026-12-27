/**
 * Server-side PayPal REST API v2 Integration (`/v1/oauth2/token` & `/v2/checkout/orders`)
 * Keeps `PAYPAL_CLIENT_SECRET` strictly on the Node.js server (`process.env`).
 */

export interface PayPalPublicConfig {
  configured: boolean;
  clientId: string | null;
  env: 'sandbox' | 'live';
  sandboxAvailable: boolean;
  directPayUrlBase: string | null;
  receiverEmail: string | null;
}

interface CachedAccessToken {
  token: string;
  expiresAtMs: number;
}

let cachedToken: CachedAccessToken | null = null;

export function isProductionRuntime(): boolean {
  return process.env.NODE_ENV === 'production' || process.argv.includes('--prod');
}

export function getPayPalEnvMode(): 'sandbox' | 'live' {
  // P0-5: Only allow live PayPal charges on production; local/dev ALWAYS uses sandbox!
  if (!isProductionRuntime()) return 'sandbox';
  return process.env.PAYPAL_ENV?.trim().toLowerCase() === 'live' ? 'live' : 'sandbox';
}

function getPayPalApiBaseUrl(): string {
  return getPayPalEnvMode() === 'live'
    ? 'https://api-m.paypal.com'
    : 'https://api-m.sandbox.paypal.com';
}

export function isPayPalServerConfigured(): boolean {
  const clientId = process.env.PAYPAL_CLIENT_ID?.trim() ?? '';
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET?.trim() ?? '';
  return clientId.length > 8 && clientSecret.length > 8;
}

export function getPayPalPublicConfig(): PayPalPublicConfig {
  const configured = isPayPalServerConfigured();
  return {
    configured,
    clientId: configured ? (process.env.PAYPAL_CLIENT_ID?.trim() ?? null) : null,
    env: getPayPalEnvMode(),
    sandboxAvailable: process.env.DEV_SANDBOX_PAYMENTS !== 'false',
    directPayUrlBase:
      process.env.PAYPAL_ME_URL?.trim() ||
      process.env.PAYPAL_CHECKOUT_FALLBACK_URL?.trim() ||
      null,
    receiverEmail: process.env.PAYPAL_RECEIVER_EMAIL?.trim() || 'admin@grandline.com',
  };
}

async function fetchPayPalAccessToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAtMs - 30_000) {
    return cachedToken.token;
  }

  const clientId = process.env.PAYPAL_CLIENT_ID?.trim() ?? '';
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET?.trim() ?? '';
  if (!clientId || !clientSecret) {
    throw new Error('PAYPAL_CLIENT_ID hoặc PAYPAL_CLIENT_SECRET chưa được cấu hình trên máy chủ.');
  }

  const basicAuth = Buffer.from(`${clientId}:${clientSecret}`, 'utf8').toString('base64');
  const res = await fetch(`${getPayPalApiBaseUrl()}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basicAuth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: 'grant_type=client_credentials',
  });

  if (!res.ok) {
    throw new Error(`Không thể xác thực PayPal OAuth2 (HTTP ${res.status}).`);
  }

  const data = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) {
    throw new Error('Phản hồi xác thực PayPal thiếu access_token.');
  }

  const ttlSec = Math.max(60, Number(data.expires_in) || 3200);
  cachedToken = {
    token: data.access_token,
    expiresAtMs: Date.now() + ttlSec * 1000,
  };
  return cachedToken.token;
}

export async function createPayPalRemoteOrder(params: {
  internalOrderId: string;
  packageName: string;
  amountUsd: number;
}): Promise<{ paypalOrderId: string; approveUrl: string | null }> {
  const accessToken = await fetchPayPalAccessToken();
  const formattedUsd = params.amountUsd.toFixed(2);

  const res = await fetch(`${getPayPalApiBaseUrl()}/v2/checkout/orders`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'PayPal-Request-Id': params.internalOrderId,
    },
    body: JSON.stringify({
      intent: 'CAPTURE',
      purchase_units: [
        {
          reference_id: params.internalOrderId,
          custom_id: params.internalOrderId,
          description: `GRAND BATTLE GROUNDS - ${params.packageName}`,
          amount: {
            currency_code: 'USD',
            value: formattedUsd,
          },
        },
      ],
      application_context: {
        brand_name: 'GRAND BATTLE GROUNDS',
        shipping_preference: 'NO_SHIPPING',
        user_action: 'PAY_NOW',
      },
    }),
  });

  const payload = (await res.json().catch(() => ({}))) as {
    id?: string;
    message?: string;
    links?: Array<{ rel?: string; href?: string }>;
  };

  if (!res.ok || !payload.id) {
    throw new Error(
      payload.message || `Tạo đơn PayPal thất bại (HTTP ${res.status}).`
    );
  }

  const approveLink =
    payload.links?.find((l) => l.rel === 'approve' || l.rel === 'payer-action')?.href ?? null;

  return {
    paypalOrderId: payload.id,
    approveUrl: approveLink,
  };
}

export async function capturePayPalRemoteOrder(params: {
  paypalOrderId: string;
  expectedUsd: number;
}): Promise<{ captureId: string; status: string }> {
  const cleanId = params.paypalOrderId.trim();
  if (!/^[A-Za-z0-9_-]{6,48}$/.test(cleanId)) {
    throw new Error('Mã đơn PayPal không hợp lệ.');
  }

  const accessToken = await fetchPayPalAccessToken();
  const res = await fetch(
    `${getPayPalApiBaseUrl()}/v2/checkout/orders/${encodeURIComponent(cleanId)}/capture`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
    }
  );

  const payload = (await res.json().catch(() => ({}))) as {
    id?: string;
    status?: string;
    message?: string;
    purchase_units?: Array<{
      payments?: {
        captures?: Array<{
          id?: string;
          status?: string;
          amount?: { currency_code?: string; value?: string };
        }>;
      };
    }>;
  };

  if (!res.ok) {
    throw new Error(payload.message || `Capture PayPal thất bại (HTTP ${res.status}).`);
  }

  const capture = payload.purchase_units?.[0]?.payments?.captures?.[0];
  const finalStatus = capture?.status ?? payload.status ?? '';
  if (finalStatus !== 'COMPLETED') {
    throw new Error(`Đơn PayPal chưa hoàn tất thanh toán (Trạng thái: ${finalStatus || 'UNKNOWN'}).`);
  }

  if (capture?.amount?.value) {
    const paidUsd = Number(capture.amount.value);
    if (
      capture.amount.currency_code !== 'USD' ||
      !Number.isFinite(paidUsd) ||
      Math.abs(paidUsd - params.expectedUsd) > 0.02
    ) {
      throw new Error('Số tiền thanh toán PayPal không khớp với gói đã chọn.');
    }
  }

  return {
    captureId: capture?.id ?? cleanId,
    status: finalStatus,
  };
}

export interface PayPalWebhookVerificationInput {
  headers: Record<string, string | string[] | undefined>;
  webhookEvent: unknown;
  webhookId?: string;
}

function readHeaderString(
  headers: Record<string, string | string[] | undefined>,
  key: string
): string {
  const val = headers[key] ?? headers[key.toLowerCase()];
  if (typeof val === 'string') return val.trim();
  if (Array.isArray(val) && typeof val[0] === 'string') return val[0].trim();
  return '';
}

/**
 * Verifies a PayPal webhook event authenticity using PayPal's official
 * `POST /v1/notifications/verify-webhook-signature` REST API (P0-5).
 * Returns `true` strictly when PayPal responds with `verification_status === 'SUCCESS'`.
 */
export async function verifyPayPalWebhookSignature(
  input: PayPalWebhookVerificationInput
): Promise<boolean> {
  const webhookId = (input.webhookId ?? process.env.PAYPAL_WEBHOOK_ID ?? '').trim();
  if (!webhookId || !isPayPalServerConfigured()) {
    return false;
  }

  const transmissionId = readHeaderString(input.headers, 'paypal-transmission-id');
  const transmissionTime = readHeaderString(input.headers, 'paypal-transmission-time');
  const transmissionSig = readHeaderString(input.headers, 'paypal-transmission-sig');
  const certUrl = readHeaderString(input.headers, 'paypal-cert-url');
  const authAlgo = readHeaderString(input.headers, 'paypal-auth-algo');

  if (!transmissionId || !transmissionTime || !transmissionSig || !certUrl || !authAlgo) {
    return false;
  }

  // Ensure PayPal cert URL strictly targets paypal.com over HTTPS to avoid SSRF tricks
  try {
    const parsedCert = new URL(certUrl);
    if (
      parsedCert.protocol !== 'https:' ||
      !(parsedCert.hostname === 'api.paypal.com' || parsedCert.hostname.endsWith('.paypal.com'))
    ) {
      return false;
    }
  } catch {
    return false;
  }

  const accessToken = await fetchPayPalAccessToken();
  const res = await fetch(`${getPayPalApiBaseUrl()}/v1/notifications/verify-webhook-signature`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      auth_algo: authAlgo,
      cert_url: certUrl,
      transmission_id: transmissionId,
      transmission_sig: transmissionSig,
      transmission_time: transmissionTime,
      webhook_id: webhookId,
      webhook_event: input.webhookEvent,
    }),
  });

  if (!res.ok) return false;
  const payload = (await res.json().catch(() => ({}))) as { verification_status?: string };
  return payload.verification_status === 'SUCCESS';
}
