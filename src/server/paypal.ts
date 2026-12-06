/**
 * Server-side PayPal REST API v2 Integration (`/v1/oauth2/token` & `/v2/checkout/orders`)
 * Keeps `PAYPAL_CLIENT_SECRET` strictly on the Node.js server (`process.env`).
 */

export interface PayPalPublicConfig {
  configured: boolean;
  clientId: string | null;
  env: 'sandbox' | 'live';
  sandboxAvailable: boolean;
}

interface CachedAccessToken {
  token: string;
  expiresAtMs: number;
}

let cachedToken: CachedAccessToken | null = null;

export function getPayPalEnvMode(): 'sandbox' | 'live' {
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
          description: `Grand Line Duel 3D - ${params.packageName}`,
          amount: {
            currency_code: 'USD',
            value: formattedUsd,
          },
        },
      ],
      application_context: {
        brand_name: 'Grand Line Duel 3D',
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
