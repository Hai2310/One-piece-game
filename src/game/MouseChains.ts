import { mixedTier, mixedById, MIXED_SKILLS, MOUSE_CHAIN_GAP_MS, MOUSE_SKILLS, mouseSequenceLabel, type MouseAttack } from '../../shared/mouseCombos';
import { getCustomSkillById, normalizeCustomKeyCode, type CustomSkillBinding } from '../../shared/customSkillsCatalog';
import type { Fighter } from './Fighter';
import { getAppLanguage } from '../i18n';

// A locked longer combination must never resolve as a shorter one by dropping clicks.
const prefixes = new Set<string>();
const complete = new Set<string>();
for (const {route} of [...MOUSE_SKILLS, ...MIXED_SKILLS]) {
  complete.add(route.key);
  let key = route.key;
  while (key.includes('+')) {
    key = key.slice(0, key.lastIndexOf('+'));
    prefixes.add(key);
  }
}

export class MouseChains {
  private tier = 0;
  private defaults = new Map<string, string>();
  private routes = new Map<string, string>();
  private owner?: Fighter;
  private form = '';
  private key = '';
  private deadline = 0;
  private badge?: HTMLDivElement;

  setOwned(ids: readonly string[]) {
    const owned = new Set(ids);
    this.tier = mixedTier(ids);
    const next = new Map<string, string>();
    for (const {route,id} of MIXED_SKILLS) {
      if (Math.max(route.left,route.right) <= this.tier) next.set(route.key, id);
    }
    for (const skill of MOUSE_SKILLS) {
      if (owned.has(skill.id)) next.set(skill.route.key, skill.id);
    }
    if (next.size !== this.defaults.size || [...next.keys()].some(key => !this.defaults.has(key))) {
      this.reset();
      this.defaults = next;
    }
  }

  get mixedTier() { return this.tier; }

  get pending() { return !!this.key; }

  get pendingRoute() {
    const id = this.routes.get(this.key);
    return id ? (mixedById.get(id) ?? getCustomSkillById(id))?.route : undefined;
  }

  reset() {
    if (!this.owner && !this.key) return;
    this.key = '';
    this.owner = undefined;
    this.deadline = 0;
    if (this.badge) this.badge.hidden = true;
  }

  dispose() {
    this.reset();
    this.badge?.remove();
  }

  private sameForm(hero: Fighter) {
    return this.owner === hero && this.form === hero.currentForm.id + ':' + hero.subMode;
  }

  expire(hero: Fighter, now: number): CustomSkillBinding | undefined {
    if (!this.key) return;
    if (!this.sameForm(hero)) { this.reset(); return; }
    if (now >= this.deadline) return this.finish();
  }

  private finish() {
    const keyCode = this.key;
    const skillId = this.routes.get(keyCode);
    this.reset();
    return skillId ? { keyCode, skillId } : undefined;
  }

  acceptsKey(hero: Fighter, key: 'U'|'Q'|'E', now: number) {
    if (!this.tier || !this.key || !this.sameForm(hero) || now >= this.deadline) return false;
    const candidate = this.key + '+' + key;
    // With a smaller pack, never hijack a regular skill after too many mouse clicks.
    return this.routes.has(candidate) || (this.key.endsWith('+' + key) && complete.has(candidate));
  }

  press(hero: Fighter, button: MouseAttack | 'U' | 'Q' | 'E', now: number): CustomSkillBinding | undefined {
    if (!this.sameForm(hero) || now >= this.deadline) this.reset();
    if (!this.key) {
      this.owner = hero;
      this.form = hero.currentForm.id + ':' + hero.subMode;
      this.routes = new Map(this.defaults);
      for (const b of hero.getActiveCustomSkills()) {
        if (b.keyCode.startsWith('Mouse') && b.keyCode.includes('+')) {
          this.routes.set(normalizeCustomKeyCode(b.keyCode), b.skillId);
        }
      }
    }
    if (!this.routes.size) { this.reset(); return; }
    this.key = this.key ? this.key + '+' + button : button;
    // Keep only a valid prefix. A longer sequence can start inside an ordinary attack chain.
    while (this.key) {
      if (this.defaults.size && prefixes.has(this.key) &&
          (this.tier || !this.key.startsWith('MouseRight'))) break;
      if (this.defaults.size && complete.has(this.key)) return this.finish();
      const prefix = this.key + '+';
      let longer = false;
      for (const route of this.routes.keys()) {
        if (route.startsWith(prefix)) { longer = true; break; }
      }
      if (longer) break;
      if (this.routes.has(this.key)) return this.finish();
      const split = this.key.indexOf('+');
      if (split < 0) { this.reset(); return; }
      this.key = this.key.slice(split + 1);
    }
    this.deadline = now + MOUSE_CHAIN_GAP_MS;
    if (!this.key.includes('+')) {
      if (this.badge) this.badge.hidden = true;
      return;
    }
    if (!this.badge) {
      this.badge = document.createElement('div');
      this.badge.style.cssText = 'position:fixed;bottom:24%;left:50%;transform:translateX(-50%);z-index:35;pointer-events:none;padding:6px 14px;border-radius:16px;background:#071125e8;border:1px solid #67e8f9aa;color:#a5f3fc;font:700 12px system-ui;white-space:nowrap';
      document.body.appendChild(this.badge);
    }
    const en = getAppLanguage() === 'en';
    const id = this.routes.get(this.key) ?? '';
    const skill = mixedById.get(id) ?? getCustomSkillById(id);
    this.badge.hidden = false;
    this.badge.style.color = skill ? '#ffe397' : '#a5f3fc';
    const label = skill ? '  ·  ' + (en ? skill.nameEn : skill.name)
      : complete.has(this.key) ? (en ? '  ·  Locked' : '  ·  Chưa mở') : ' …';
    this.badge.textContent = mouseSequenceLabel(this.key, en) + label;
  }
}
