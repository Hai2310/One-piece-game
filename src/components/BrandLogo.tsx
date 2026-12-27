export const BRAND_NAME = 'GRAND BATTLE GROUNDS';
export const BRAND_EMBLEM_SRC = '/assets/brand/emblem_grand_battle_grounds.png';
export const BRAND_LOGO_SRC = '/assets/brand/logo_grand_battle_grounds.png';

export function BrandEmblem({ className, alt }: { className?: string; alt?: string }) {
  return (
    <img
      src={BRAND_EMBLEM_SRC}
      alt={alt ?? ''}
      decoding="async"
      draggable={false}
      className={
        className ??
        'h-9 w-9 object-contain select-none shrink-0 drop-shadow-[0_2px_10px_rgba(229,184,75,0.35)]'
      }
    />
  );
}

export function BrandTitleLogo({
  className,
  alt,
  priority,
}: {
  className?: string;
  alt?: string;
  priority?: boolean;
}) {
  return (
    <img
      src={BRAND_LOGO_SRC}
      alt={alt ?? BRAND_NAME}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : undefined}
      decoding="async"
      draggable={false}
      className={
        className ??
        'h-20 w-auto object-contain select-none drop-shadow-[0_6px_24px_rgba(229,184,75,0.28)]'
      }
    />
  );
}
