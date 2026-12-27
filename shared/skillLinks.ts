// Lower-power versions of metered skills. These share the native slot's cooldown.
export const ENERGY_LINK_COST = 14;
export const ENERGY_LINKS = {
  link_U_neutral: { damage: 94, range: 10, cd: 3.2 },
  link_W_U: { damage: 104, range: 12, cd: 3.6 },
  link_S_U: { damage: 98, range: 9, cd: 3.4 },
  link_I_neutral: { damage: 116, range: 11, cd: 4.0 },
  link_W_I: { damage: 124, range: 13, cd: 4.5 },
  link_S_I: { damage: 112, range: 10, cd: 4.2 },
} as const;

export function energyLink(id?: string) {
  return id && Object.hasOwn(ENERGY_LINKS, id) ? ENERGY_LINKS[id as keyof typeof ENERGY_LINKS] : undefined;
}
