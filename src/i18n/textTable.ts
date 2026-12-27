/**
 * A table of Vietnamese texts with their English, for texts that are made somewhere else (by the
 * server, by the fight engine) and only reach the screen as finished strings.
 *
 * `{}` stands for a value inside the text. In the English line `{}` takes the values in their order,
 * `{1}`, `{2}` take one by its place, and `{=}` keeps the value untouched (a player's name).
 * A text without values is also known in capitals ("Trụ Ngoài" and "TRỤ NGOÀI").
 */
export type TextPair = readonly [vi: string, en: string];
export type NameInEnglish = (value: string) => string;

interface FilledText {
  readonly re: RegExp;
  readonly en: string;
}

const HOLE = /\{(=?)(\d?)\}/g;
const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Returns the English line of a text, or `null` when the table does not know the text. */
export function createTextTable(
  pairs: readonly TextPair[]
): (raw: string, nameInEnglish?: NameInEnglish) => string | null {
  let exact: Map<string, string> | null = null;
  let filled: FilledText[] = [];

  const build = (): Map<string, string> => {
    const map = new Map<string, string>();
    const withValues: { literal: number; text: FilledText }[] = [];
    for (const [vi, en] of pairs) {
      if (!vi.includes('{}')) {
        map.set(vi, en);
        const capitals = vi.toUpperCase();
        if (!map.has(capitals)) map.set(capitals, en.toUpperCase());
        continue;
      }
      const pieces = vi.split('{}');
      withValues.push({
        literal: pieces.join('').length,
        text: { re: new RegExp(`^${pieces.map(escapeRegExp).join('(.*?)')}$`, 's'), en },
      });
    }
    // the text with the most fixed words wins, so that "{} · …" never swallows a longer sentence
    filled = withValues.sort((a, b) => b.literal - a.literal).map((w) => w.text);
    return map;
  };

  return (raw, nameInEnglish = (value) => value) => {
    exact ??= build();
    const known = exact;
    const text = raw.trim();
    const whole = known.get(text);
    if (whole !== undefined) return whole;
    for (const { re, en } of filled) {
      const match = re.exec(text);
      if (!match) continue;
      let next = 0;
      return en.replace(HOLE, (_hole, keep: string, place: string) => {
        const value = match[place ? Number(place) : ++next] ?? '';
        return keep ? value : known.get(value) ?? nameInEnglish(value);
      });
    }
    return null;
  };
}
