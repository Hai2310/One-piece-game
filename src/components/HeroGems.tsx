import { payHeroGems } from '../network/shopPrice';

/** Diamond price of a hero as this account pays it, with the normal price struck out while it is lower. */
export function HeroGems({ id, base }: { id: string; base: number }) {
  const now = payHeroGems(id, base);
  if (now >= base) return <>{base.toLocaleString('en-US')}</>;
  return (
    <>
      <s className="mr-1 font-semibold opacity-60">{base.toLocaleString('en-US')}</s>
      {now.toLocaleString('en-US')}
    </>
  );
}
