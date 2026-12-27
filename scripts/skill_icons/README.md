# Skill pictures

Draws one picture for every move of every hero form, for the three special moves, and for everything sold in the skill shop (custom skills, mouse chains, packs, scrolls, combos). The heroes, weapons and creatures are the game's own 3D models. Light, effects and signs are drawn by the code in `lib/`. Nothing is downloaded and no paid tool is used.

The game reads the pictures through `src/game/skillArt.ts`; `src/game/skillArt.test.ts` fails when a move has no picture of its own.

## Drawing

Needs Node, a headless Chrome (`npx playwright install chromium-headless-shell`) and about 2 GB of free memory.

```bash
npx tsx scripts/skill_icons/dump.ts             # moves of the game -> working folder
node scripts/skill_icons/jobs.mjs               # tables + moves -> list of pictures; reports moves without a line
node scripts/skill_icons/draw.mjs zoro_2 luffy_y shop_scroll_zoro   # ids or beginnings of ids; nothing = all 1129
python3 scripts/skill_icons/sheet.py look.jpg zoro_2                # look at them side by side
node scripts/skill_icons/install.mjs            # copy into public/assets/skills
```

Then raise `VERSION` in `src/game/skillArt.ts`, because browsers keep a file name for days.

The working folder is `/tmp/skill_icons` (`ICON_WORK` changes it). `install.mjs` copies only what is in there, so a few new pictures can be drawn without the rest.

## A new hero or move

Add its lines to `tables/`, one line per move in the order of the game data:

| File | Line |
|---|---|
| `moves_a.txt`, `moves_b.txt` | `## hero\|form`, then seven lines `recipe view PALETTE ALT {options}` |
| `special.txt` | `## hero`, then awakened, desperation and finisher as `form recipe view PALETTE ALT {options}` |
| `shop.txt` | `id hero form recipe view PALETTE ALT {options}`, or `id - - …` without a hero |
| `scrolls.txt` | `id form …` with the hero of the scroll, `id hero/form …` or `id - …` |

- **Recipes** are the functions `R.…` in `lib/rec.js` (`gat`, `slash`, `beam`, `wave`, `beast`, …); their options are read from `o`.
- **Views** are single letters, listed as `I.LET` in `lib/rec.js` (`r` ready, `p` punch, `h` slash, `x` without the hero, …).
- **Palettes** are in `PAL` in `lib/rec.js` (`FIRE`, `ICE`, `HAKI`, …).
- **Camera** corrections for models without hand joints are in `lib/base.js`.
