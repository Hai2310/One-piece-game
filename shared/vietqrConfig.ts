/**
 * Official VietQR NAPAS 24/7 Beneficiary Configuration (MB Bank Vietnam)
 */
export const VIETQR_MB_CONFIG = {
  bankCode: 'MB',
  bankBin: '970422',
  bankName: 'MB Bank (Ngân Hàng Quân Đội · NAPAS 24/7)',
  bankShortName: 'MB Bank',
  accountNumber: '0363688435',
  accountHolder: 'HOANG MINH HAI',
  fallbackQrAsset: '/assets/payments/vietqr_mbbank.jpg',
} as const;

export interface VietQrInstructions {
  bankCode: string;
  bankBin: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  amountVnd: number;
  transferContent: string;
  qrImageUrl: string;
  fallbackQrAsset: string;
}

/**
 * Generates an official VietQR QuickLink PNG with pre-filled VND amount,
 * transfer memo (`GLDxxxxxx`), and beneficiary name `HOANG MINH HAI`.
 */
export function buildVietQrImageUrl(amountVnd: number, transferContent: string): string {
  const cleanAmount = Math.max(1000, Math.round(Number(amountVnd) || 0));
  const cleanMemo = transferContent.trim().replace(/[^A-Za-z0-9 _-]/g, '').slice(0, 36);
  const params = new URLSearchParams({
    amount: String(cleanAmount),
    addInfo: cleanMemo,
    accountName: VIETQR_MB_CONFIG.accountHolder,
  });
  return `https://img.vietqr.io/image/${VIETQR_MB_CONFIG.bankCode}-${VIETQR_MB_CONFIG.accountNumber}-compact2.png?${params.toString()}`;
}

export function buildVietQrInstructions(
  amountVnd: number,
  transferContent: string
): VietQrInstructions {
  return {
    bankCode: VIETQR_MB_CONFIG.bankCode,
    bankBin: VIETQR_MB_CONFIG.bankBin,
    bankName: VIETQR_MB_CONFIG.bankName,
    accountNumber: VIETQR_MB_CONFIG.accountNumber,
    accountHolder: VIETQR_MB_CONFIG.accountHolder,
    amountVnd: Math.max(1000, Math.round(amountVnd)),
    transferContent,
    qrImageUrl: buildVietQrImageUrl(amountVnd, transferContent),
    fallbackQrAsset: VIETQR_MB_CONFIG.fallbackQrAsset,
  };
}

/**
 * Extracts `GLD` + 6 hex chars transfer code from raw bank webhook description/memo.
 */
export function extractVietQrOrderCode(rawContent: string): string | null {
  if (!rawContent || typeof rawContent !== 'string') return null;
  const match = rawContent.toUpperCase().match(/\b(GLD[A-F0-9]{6})\b/);
  return match ? match[1] : null;
}
