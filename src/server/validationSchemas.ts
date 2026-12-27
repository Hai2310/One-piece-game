import { z } from 'zod';

/**
 * Shared Zod v4 request-body validation schemas & parser helper for Grand Line Duel 3D API routes.
 * Keeps malformed or injected payloads failing fast with HTTP 400 while remaining 100% backward
 * compatible with all frontend (`LiveOpsClient`) and E2E payloads.
 */

export const SHOP_ITEM_TYPES = [
  'FIGHTER',
  'SKIN',
  'SKILL_VARIANT',
  'AWAKEN_TIER',
  'COSMETIC',
  'RUNE',
  'SKILL_SCROLL',
  'CUSTOM_SKILL',
  'COMBO_TECH',
  'BATTLE_ITEM',
] as const;

export const SHOP_CURRENCIES = ['GOLD', 'DIAMONDS'] as const;

export const PAYMENT_PROVIDERS = ['PAYPAL', 'VIETQR', 'STRIPE', 'SANDBOX'] as const;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PACKAGE_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
const MAX_CUSTOM_AVATAR_URL_CHARS = 450_000;

export const registerBodySchema = z.object({
  email: z
    .string({ error: 'Địa chỉ Email không hợp lệ.' })
    .trim()
    .toLowerCase()
    .max(120, 'Địa chỉ Email không hợp lệ.')
    .regex(EMAIL_PATTERN, 'Địa chỉ Email không hợp lệ.'),
  username: z
    .string({ error: 'Tên Thuyền Trưởng cần tối thiểu 2 ký tự.' })
    .transform((value) => value.trim().replace(/[<>]/g, ''))
    .refine((value) => value.length >= 2, {
      message: 'Tên Thuyền Trưởng cần tối thiểu 2 ký tự.',
    })
    .refine((value) => value.length <= 24, {
      message: 'Tên Thuyền Trưởng tối đa 24 ký tự.',
    }),
  password: z
    .string({ error: 'Mật khẩu bảo mật cần từ 6 đến 128 ký tự.' })
    .min(6, 'Mật khẩu bảo mật cần từ 6 đến 128 ký tự.')
    .max(128, 'Mật khẩu bảo mật cần từ 6 đến 128 ký tự.'),
  referralCode: z
    .string({ error: 'Mã giới thiệu không hợp lệ.' })
    .trim()
    .max(32, 'Mã giới thiệu không hợp lệ.')
    .nullish()
    .transform((value) => {
      if (!value) return undefined;
      return value.slice(0, 16);
    }),
});

export type RegisterBodyInput = z.infer<typeof registerBodySchema>;

export const loginBodySchema = z
  .object({
    identifier: z
      .string({ error: 'Vui lòng nhập Email / Tên Thuyền Trưởng và Mật khẩu.' })
      .trim()
      .max(120, 'Thông tin đăng nhập quá dài.')
      .nullish(),
    email: z
      .string({ error: 'Vui lòng nhập Email / Tên Thuyền Trưởng và Mật khẩu.' })
      .trim()
      .max(120, 'Địa chỉ Email quá dài.')
      .nullish(),
    password: z
      .string({ error: 'Vui lòng nhập Email / Tên Thuyền Trưởng và Mật khẩu.' })
      .min(1, 'Vui lòng nhập Email / Tên Thuyền Trưởng và Mật khẩu.')
      .max(128, 'Mật khẩu không hợp lệ.'),
  })
  .transform((value) => ({
    identifier: value.identifier || value.email || '',
    password: value.password,
  }))
  .refine((value) => value.identifier.length > 0, {
    message: 'Vui lòng nhập Email / Tên Thuyền Trưởng và Mật khẩu.',
  });

export type LoginBodyInput = z.infer<typeof loginBodySchema>;

export const avatarUpdateBodySchema = z
  .object({
    showcaseFighterId: z
      .string({ error: 'Tướng đại diện không hợp lệ.' })
      .trim()
      .min(1, 'Tướng đại diện không hợp lệ.')
      .max(64, 'Tướng đại diện không hợp lệ.')
      .optional(),
    fighterId: z
      .string({ error: 'Tướng đại diện không hợp lệ.' })
      .trim()
      .min(1, 'Tướng đại diện không hợp lệ.')
      .max(64, 'Tướng đại diện không hợp lệ.')
      .optional(),
    customAvatarUrl: z
      .string({
        error: 'Định dạng ảnh đại diện không hợp lệ (chỉ hỗ trợ PNG, JPEG hoặc WebP).',
      })
      .trim()
      .min(1, 'Dữ liệu ảnh đại diện rỗng hoặc không hợp lệ.')
      .max(
        MAX_CUSTOM_AVATAR_URL_CHARS,
        'Ảnh đại diện vượt quá giới hạn dung lượng (~400KB). Vui lòng chọn ảnh nhỏ hơn.'
      )
      .nullable()
      .optional(),
    avatarFrameId: z
      .string()
      .trim()
      .min(1)
      .max(64)
      .optional(),
    profileBannerTheme: z
      .string()
      .trim()
      .min(1)
      .max(64)
      .optional(),
    profileBio: z
      .string()
      .max(180)
      .optional(),
  })
  .refine(
    (value) =>
      value.showcaseFighterId !== undefined ||
      value.fighterId !== undefined ||
      value.customAvatarUrl !== undefined ||
      value.avatarFrameId !== undefined ||
      value.profileBannerTheme !== undefined ||
      value.profileBio !== undefined,
    {
      message: 'Vui lòng chọn tướng đại diện, ảnh tải lên hoặc tuỳ chỉnh hồ sơ cần lưu.',
    }
  );

export type AvatarUpdateBodyInput = z.infer<typeof avatarUpdateBodySchema>;

export const paymentOrderBodySchema = z.object({
  packageId: z
    .string({ error: 'Thiếu mã gói nạp hợp lệ.' })
    .trim()
    .min(1, 'Thiếu mã gói nạp hợp lệ.')
    .max(64, 'Mã gói nạp không hợp lệ.')
    .regex(PACKAGE_ID_PATTERN, 'Mã gói nạp không hợp lệ.'),
  provider: z
    .enum(PAYMENT_PROVIDERS, { error: 'Cổng thanh toán không hợp lệ.' })
    .optional(),
});

export type PaymentOrderBodyInput = z.infer<typeof paymentOrderBodySchema>;

export const purchaseItemBodySchema = z.object({
  itemType: z.enum(SHOP_ITEM_TYPES, {
    error: 'Thông tin mua vật phẩm không hợp lệ.',
  }),
  itemId: z
    .string({ error: 'Thông tin mua vật phẩm không hợp lệ.' })
    .trim()
    .min(1, 'Thông tin mua vật phẩm không hợp lệ.')
    .max(120, 'Mã vật phẩm không hợp lệ.'),
  currency: z.enum(SHOP_CURRENCIES, {
    error: 'Loại tiền tệ không hợp lệ.',
  }),
  fighterId: z
    .string({ error: 'Mã nhân vật không hợp lệ.' })
    .trim()
    .min(1, 'Mã nhân vật không hợp lệ.')
    .max(64, 'Mã nhân vật không hợp lệ.')
    .optional(),
  idempotencyKey: z
    .string({ error: 'Khóa giao dịch không hợp lệ.' })
    .trim()
    .min(1, 'Khóa giao dịch không hợp lệ.')
    .max(120, 'Khóa giao dịch không hợp lệ.')
    .optional(),
});

export type PurchaseItemBodyInput = z.infer<typeof purchaseItemBodySchema>;

export const claimMilestoneBodySchema = z
  .object({
    milestoneId: z
      .string({ error: 'Mã mốc phần thưởng không hợp lệ.' })
      .trim()
      .min(1, 'Mã mốc phần thưởng không hợp lệ.')
      .max(80, 'Mã mốc phần thưởng không hợp lệ.')
      .regex(PACKAGE_ID_PATTERN, 'Mã mốc phần thưởng không hợp lệ.')
      .optional(),
    milestoneIds: z
      .array(
        z
          .string({ error: 'Danh sách mã mốc không hợp lệ.' })
          .trim()
          .min(1, 'Mã mốc phần thưởng không hợp lệ.')
          .max(80, 'Mã mốc phần thưởng không hợp lệ.')
          .regex(PACKAGE_ID_PATTERN, 'Mã mốc phần thưởng không hợp lệ.'),
        { error: 'Danh sách mã mốc không hợp lệ.' }
      )
      .max(64, 'Số lượng mốc nhận cùng lúc vượt quá giới hạn.')
      .optional(),
  })
  .transform((value) => {
    const merged: string[] = [];
    if (value.milestoneId) {
      merged.push(value.milestoneId);
    }
    if (Array.isArray(value.milestoneIds)) {
      for (const id of value.milestoneIds) {
        if (id && !merged.includes(id)) {
          merged.push(id);
        }
      }
    }
    return {
      milestoneId: value.milestoneId,
      milestoneIds: merged,
    };
  })
  .refine((value) => value.milestoneIds.length > 0, {
    message: 'Vui lòng chọn ít nhất 1 mốc sự kiện hoặc nhiệm vụ cần nhận thưởng.',
  });

export type ClaimMilestoneBodyInput = z.infer<typeof claimMilestoneBodySchema>;

export const claimLevelMilestoneBodySchema = z.object({
  level: z
    .number({ error: 'Cấp độ mốc thưởng không hợp lệ.' })
    .int('Cấp độ mốc thưởng phải là số nguyên.')
    .min(1, 'Cấp độ mốc thưởng tối thiểu là Lv.1.')
    .max(100, 'Cấp độ mốc thưởng tối đa là MAX Lv.100.'),
});

export type ClaimLevelMilestoneBodyInput = z.infer<typeof claimLevelMilestoneBodySchema>;

export const claimIslandClearBodySchema = z.object({
  islandIndex: z
    .number({ error: 'Chỉ số Đảo Cốt Truyện không hợp lệ (1–8).' })
    .int('Chỉ số Đảo Cốt Truyện phải là số nguyên (1–8).')
    .min(1, 'Chỉ số Đảo Cốt Truyện hợp lệ từ Đảo 1 đến Đảo 8.')
    .max(8, 'Chỉ số Đảo Cốt Truyện hợp lệ từ Đảo 1 đến Đảo 8.'),
});

export type ClaimIslandClearBodyInput = z.infer<typeof claimIslandClearBodySchema>;

export const claimBountyContractBodySchema = z.object({
  contractId: z
    .string({ error: 'Mã Hợp Đồng Truy Nã không hợp lệ.' })
    .trim()
    .min(1, 'Vui lòng chọn Hợp Đồng Truy Nã cần nhận thưởng.')
    .max(80, 'Mã Hợp Đồng Truy Nã không hợp lệ.')
    .regex(PACKAGE_ID_PATTERN, 'Mã Hợp Đồng Truy Nã không hợp lệ.'),
});

export type ClaimBountyContractBodyInput = z.infer<typeof claimBountyContractBodySchema>;

export type ZodParseResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export function parseBodyWithZod<TSchema extends z.ZodType>(
  schema: TSchema,
  body: unknown,
  fallbackError = 'Dữ liệu yêu cầu không hợp lệ.'
): ZodParseResult<z.infer<TSchema>> {
  const result = schema.safeParse(body);
  if (result.success) {
    return { ok: true, data: result.data };
  }

  const firstIssue = result.error.issues[0];
  const rawMessage = firstIssue?.message?.trim();
  if (!rawMessage || rawMessage.startsWith('Invalid input:')) {
    return { ok: false, error: fallbackError };
  }

  return { ok: false, error: rawMessage };
}
