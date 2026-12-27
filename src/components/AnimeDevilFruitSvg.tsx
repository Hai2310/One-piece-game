import React, { useEffect, useState } from 'react';
import type { FighterId } from '../../shared/economyCatalog';

export const DEVIL_FRUIT_BLENDER_PNG_IDS = new Set<FighterId>([
  'luffy',
  'luffy_post_ts',
  'kaido',
  'lucci_cp0',
  'loki_elbaf',
  'whitebeard_quake',
  'bigmom_soul',
  'sengoku_buddha',
  'blackbeard_dark',
  'katakuri_mochi',
  'fujitora_gravity',
  'ace_flame',
  'enel_god',
  'magellan_venom',
  'law_surgeon',
  'smoker_white',
  'marco_phoenix',
  'doflamingo_string',
  'kizaru_light',
  'akainu_magma',
  'aokiji_frost',
  'boa_empress',
  'chopper_monster',
  'chopper_pre_ts',
  'robin_pre_ts',
  'robin_bloom',
  'brook_pre_ts',
  'brook_soul',
]);

export interface AnimeDevilFruitSvgProps {
  fighterId: FighterId;
  accentHex: string;
  secondaryHex: string;
  masteryLevel?: number;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Hand-crafted One Piece Canon Devil Fruit SVG Renderer.
 * Renders each Devil Fruit User's unmistakable anime silhouette, Karakusa swirls,
 * coiled T-stem, elemental/zoan aura, and Lv.6+ Awakening Hagoromo cloud halo.
 */
export const AnimeDevilFruitSvg: React.FC<AnimeDevilFruitSvgProps> = ({
  fighterId,
  accentHex,
  secondaryHex,
  masteryLevel = 0,
  size = 'lg',
  className = '',
}) => {
  const uid = `df-${fighterId}-${size}`;
  const isAwakenedGlow = masteryLevel >= 6;
  const isApex = masteryLevel >= 10;
  const isCompact = size === 'sm';
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [fighterId]);

  const hasBlenderRender = DEVIL_FRUIT_BLENDER_PNG_IDS.has(fighterId) && !imgFailed;

  const renderCanonFruitBody = () => {
    switch (fighterId) {
      // 1. LUFFY (Gomu Gomu / Hito Hito no Mi, Model: Nika)
      case 'luffy':
      case 'luffy_post_ts': {
        const isPostTs = fighterId === 'luffy_post_ts';
        return (
          <g>
            {(isPostTs || isAwakenedGlow) && (
              <path
                d="M -52 14 C -68 2, -62 -28, -42 -32 C -34 -54, -4 -58, 8 -44 C 24 -58, 52 -46, 50 -24 C 68 -14, 66 20, 46 28 C 36 52, 4 54, -8 42 C -26 54, -52 38, -52 14 Z"
                fill="none"
                stroke="#f8fafc"
                strokeOpacity={isPostTs ? '0.68' : '0.45'}
                strokeWidth="5"
                strokeDasharray={isCompact ? undefined : '10 6'}
              />
            )}
            {/* T-Coiled Golden Stem */}
            <path
              d="M -2 -44 L -2 -62 M -2 -62 C -2 -74, 16 -76, 18 -62 C 19 -54, 8 -54, 8 -60"
              fill="none"
              stroke="#4ade80"
              strokeWidth="5.5"
              strokeLinecap="round"
            />
            <path
              d="M -2 -62 C -12 -64, -20 -58, -22 -52"
              fill="none"
              stroke="#22c55e"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            {/* Deep Violet Spherical Fruit */}
            <circle cx="0" cy="4" r="46" fill={`url(#${uid}-body)`} stroke="#c084fc" strokeWidth="2.6" />
            {/* Iconic Overlapping Karakusa S-Spirals */}
            <path
              d="M -24 -18 C -10 -32, 12 -24, 6 -8 C 2 2, -12 0, -10 -10 M -10 -10 C -8 -16, 0 -14, -2 -8"
              fill="none"
              stroke="#e9d5ff"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              d="M 22 -8 C 34 4, 24 26, 8 20 C -2 16, 0 2, 10 4"
              fill="none"
              stroke="#f5d0fe"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              d="M -26 14 C -28 32, -6 38, 0 22 C 4 12, -10 8, -14 18"
              fill="none"
              stroke="#d8b4fe"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <ellipse cx="-16" cy="-18" rx="9" ry="5" transform="rotate(-28 -16 -18)" fill="#ffffff" fillOpacity="0.28" />
          </g>
        );
      }

      // 2. ACE (Mera Mera no Mi - Flame Lobed Melon)
      case 'ace_flame':
        return (
          <g>
            {/* Outer Flames */}
            <path
              d="M -40 24 C -58 2, -48 -32, -26 -40 C -18 -58, 12 -58, 22 -38 C 48 -34, 58 2, 40 26 C 28 48, -26 48, -40 24 Z"
              fill="#f97316"
              fillOpacity="0.24"
            />
            {/* Flaming Swirl Stem */}
            <path
              d="M 0 -42 C 2 -64, 24 -70, 26 -54 C 27 -44, 14 -44, 14 -52"
              fill="none"
              stroke="#fde047"
              strokeWidth="5"
              strokeLinecap="round"
            />
            {/* Fire-Lobed Fruit Silhouette */}
            <path
              d="M 0 -42 C 28 -44, 48 -20, 44 8 C 40 36, 18 48, 0 46 C -20 48, -42 36, -44 8 C -48 -20, -28 -44, 0 -42 Z"
              fill={`url(#${uid}-body)`}
              stroke="#fb923c"
              strokeWidth="2.8"
            />
            {/* Fire-Tongue Spirals */}
            <path
              d="M -24 22 C -32 0, -14 -24, -4 -10 C 4 0, -10 12, -16 4"
              fill="none"
              stroke="#fef08a"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              d="M 10 28 C 28 24, 34 -4, 18 -14 C 8 -20, 2 -4, 14 0"
              fill="none"
              stroke="#fed7aa"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              d="M -6 -32 C 8 -28, 10 -12, -2 -10"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </g>
        );

      // 3. TRAFALGAR LAW (Ope Ope no Mi - Heart + ROOM)
      case 'law_surgeon':
        return (
          <g>
            {/* Cyan ROOM Spatial Sphere */}
            <circle
              cx="0"
              cy="4"
              r="58"
              fill="#22d3ee"
              fillOpacity="0.08"
              stroke="#22d3ee"
              strokeOpacity="0.72"
              strokeWidth="2"
              strokeDasharray="6 4"
            />
            {/* Coiled Cross T-Stem */}
            <path
              d="M 0 -28 L 0 -52 M -14 -48 C -6 -58, 6 -58, 14 -48"
              fill="none"
              stroke="#86efac"
              strokeWidth="4.8"
              strokeLinecap="round"
            />
            {/* Iconic Heart Silhouette */}
            <path
              d="M 0 48 C -30 30, -50 6, -46 -18 C -42 -38, -16 -44, 0 -26 C 16 -44, 42 -38, 46 -18 C 50 6, 30 30, 0 48 Z"
              fill={`url(#${uid}-body)`}
              stroke="#fca5a5"
              strokeWidth="2.8"
            />
            {/* Surgical Karakusa Spirals inside Heart */}
            <path
              d="M -28 -12 C -20 -26, -4 -20, -10 -6 C -14 2, -24 -2, -20 -10"
              fill="none"
              stroke="#ffe4e6"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d="M 28 -12 C 20 -26, 4 -20, 10 -6 C 14 2, 24 -2, 20 -10"
              fill="none"
              stroke="#ffe4e6"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d="M -10 16 C 0 8, 12 20, 0 30 C -8 34, -12 24, -4 20"
              fill="none"
              stroke="#fecdd3"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </g>
        );

      // 4. KAIDO (Uo Uo no Mi, Model: Seiryu - Azure Dragon Scales)
      case 'kaido':
        return (
          <g>
            {/* Dragon Horn Stem */}
            <path
              d="M 0 -46 C -4 -66, 18 -72, 22 -56 C 24 -48, 12 -48, 12 -55"
              fill="none"
              stroke="#fde047"
              strokeWidth="5"
              strokeLinecap="round"
            />
            {/* Oval Azure Dragon Fruit */}
            <ellipse
              cx="0"
              cy="4"
              rx="42"
              ry="48"
              fill={`url(#${uid}-body)`}
              stroke="#5eead4"
              strokeWidth="2.8"
            />
            {/* Layered Dragon Scale Spirals */}
            {[-20, 0, 20].map((yOff, row) => (
              <g key={row}>
                <path
                  d={`M -28 ${yOff} Q -14 ${yOff + 14} 0 ${yOff} Q 14 ${yOff + 14} 28 ${yOff}`}
                  fill="none"
                  stroke="#99f6e4"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
                <circle cx="-14" cy={yOff - 6} r="4.5" fill="none" stroke="#fde047" strokeWidth="1.8" />
                <circle cx="14" cy={yOff - 6} r="4.5" fill="none" stroke="#fde047" strokeWidth="1.8" />
              </g>
            ))}
          </g>
        );

      // 5. ROB LUCCI CP0 (Neko Neko no Mi, Model: Leopard + Dark Hagoromo)
      case 'lucci_cp0':
        return (
          <g>
            {/* Awakened Black Cloud Scarf */}
            <path
              d="M -46 24 C -60 10, -56 -16, -38 -24 C -46 -40, -18 -54, 0 -44 C 18 -54, 46 -40, 38 -24 C 56 -16, 60 10, 46 24 C 32 48, -32 48, -46 24 Z"
              fill="none"
              stroke="#1e293b"
              strokeWidth="7"
              strokeDasharray="10 4"
            />
            <path
              d="M -46 24 C -60 10, -56 -16, -38 -24"
              fill="none"
              stroke="#c084fc"
              strokeWidth="2"
              strokeOpacity="0.65"
            />
            {/* Zoan Banana/Teardrop Stem */}
            <path
              d="M 0 -46 C 4 -64, 22 -66, 20 -50"
              fill="none"
              stroke="#eab308"
              strokeWidth="4.8"
              strokeLinecap="round"
            />
            {/* Golden Amber Leopard Zoan Body */}
            <ellipse
              cx="0"
              cy="4"
              rx="38"
              ry="48"
              fill={`url(#${uid}-body)`}
              stroke="#fde047"
              strokeWidth="2.8"
            />
            {/* Leopard Rosette Spots + Karakusa Spirals */}
            {[
              { x: -16, y: -14, r: 8 },
              { x: 16, y: -12, r: 7.5 },
              { x: -18, y: 16, r: 8.5 },
              { x: 14, y: 18, r: 8 },
              { x: 0, y: 2, r: 7 },
            ].map((spot, i) => (
              <g key={i}>
                <circle
                  cx={spot.x}
                  cy={spot.y}
                  r={spot.r}
                  fill="#090d16"
                  fillOpacity="0.72"
                  stroke="#fbbf24"
                  strokeWidth="1.8"
                />
                <path
                  d={`M ${spot.x - 3} ${spot.y} C ${spot.x - 1} ${spot.y - 4}, ${spot.x + 4} ${spot.y - 2}, ${spot.x + 2} ${spot.y + 3}`}
                  fill="none"
                  stroke="#fde047"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </g>
            ))}
          </g>
        );

      // 6. CHOPPER (Hito Hito no Mi - Iconic Red Spotted Mushroom)
      case 'chopper_monster':
      case 'chopper_pre_ts':
        return (
          <g>
            {/* Mushroom Stalk */}
            <path
              d="M -16 8 L -20 44 C -20 50, 20 50, 20 44 L 16 8 Z"
              fill="#fef3c7"
              stroke="#f59e0b"
              strokeWidth="2.4"
            />
            {/* Iconic Scarlet Cap */}
            <path
              d="M -48 12 C -50 -28, -22 -46, 0 -46 C 22 -46, 50 -28, 48 12 C 32 18, -32 18, -48 12 Z"
              fill={`url(#${uid}-body)`}
              stroke="#fda4af"
              strokeWidth="2.8"
            />
            {/* Cream Spirals on Mushroom Cap */}
            <circle cx="-22" cy="-14" r="9" fill="#fff1f2" fillOpacity="0.9" />
            <circle cx="20" cy="-16" r="8" fill="#fff1f2" fillOpacity="0.9" />
            <circle cx="0" cy="-30" r="6.5" fill="#fff1f2" fillOpacity="0.9" />
            <path
              d="M -25 -14 C -22 -20, -16 -16, -20 -11"
              fill="none"
              stroke="#e11d48"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M 17 -16 C 20 -22, 26 -18, 22 -13"
              fill="none"
              stroke="#e11d48"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </g>
        );

      // 7. WHITEBEARD (Gura Gura no Mi - Quake Shattered Crystal)
      case 'whitebeard_quake':
        return (
          <g>
            <circle
              cx="0"
              cy="4"
              r="58"
              fill="none"
              stroke="#e0f2fe"
              strokeOpacity="0.45"
              strokeWidth="2"
            />
            <path
              d="M 0 -44 C 2 -64, 22 -66, 20 -50"
              fill="none"
              stroke="#bae6fd"
              strokeWidth="4.8"
              strokeLinecap="round"
            />
            <circle cx="0" cy="4" r="46" fill={`url(#${uid}-body)`} stroke="#ffffff" strokeWidth="3" />
            {/* Tectonic Air-Crack Lines */}
            <path
              d="M -34 -18 L -10 -2 L -24 14 L 4 38 M 28 -24 L 6 -4 L 30 16 L 12 32 M -10 -2 L 6 -4"
              fill="none"
              stroke="#ffffff"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        );

      // 8. BLACKBEARD (Yami Yami no Mi + Dual Quake Split)
      case 'blackbeard_dark':
        return (
          <g>
            {/* Dark Matter Tendrils */}
            <path
              d="M -42 -28 C -58 -16, -54 16, -40 30 M 44 -26 C 60 -12, 56 18, 42 32"
              fill="none"
              stroke="#6b21a8"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <path d="M 0 -46 L 0 -64 M -8 -60 L 10 -60" stroke="#a855f7" strokeWidth="4.5" strokeLinecap="round" />
            {/* Clustered Dark Void Fruit */}
            {[
              { x: -18, y: -14, r: 22 },
              { x: 18, y: -14, r: 22 },
              { x: -20, y: 14, r: 21 },
              { x: 20, y: 14, r: 21 },
              { x: 0, y: 4, r: 26 },
            ].map((lobe, idx) => (
              <circle
                key={idx}
                cx={lobe.x}
                cy={lobe.y}
                r={lobe.r}
                fill="#0f0720"
                stroke="#9333ea"
                strokeWidth="2.4"
              />
            ))}
            <path
              d="M -14 -4 C -6 -16, 10 -12, 4 2 C 0 10, -10 8, -8 0"
              fill="none"
              stroke="#e9d5ff"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            {/* Dual Gura Fracture Accent */}
            <path d="M 10 8 L 28 24 M 22 4 L 30 14" stroke="#e0f2fe" strokeWidth="2.4" strokeLinecap="round" />
          </g>
        );

      // 9. MARCO (Tori Tori no Mi, Model: Phoenix - Azure Pineapple Flames)
      case 'marco_phoenix':
        return (
          <g>
            <path
              d="M -22 -40 L -10 -66 L 0 -46 L 12 -68 L 22 -40"
              fill="none"
              stroke="#38bdf8"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <ellipse cx="0" cy="6" rx="40" ry="46" fill={`url(#${uid}-body)`} stroke="#38bdf8" strokeWidth="2.8" />
            <path
              d="M -26 -14 Q 0 6 26 -14 M -32 8 Q 0 28 32 8 M -22 28 Q 0 42 22 28"
              fill="none"
              stroke="#fde047"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M -18 -24 C -6 -10, 6 -10, 18 -24"
              fill="none"
              stroke="#bae6fd"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </g>
        );

      // 10. ENEL (Goro Goro no Mi - Thunder & Raijin Drums)
      case 'enel_god':
        return (
          <g>
            <circle
              cx="0"
              cy="4"
              r="56"
              fill="none"
              stroke="#facc15"
              strokeOpacity="0.6"
              strokeWidth="2.2"
              strokeDasharray="10 8"
            />
            <circle cx="0" cy="-52" r="6" fill="#facc15" />
            <circle cx="-48" cy="28" r="6" fill="#facc15" />
            <circle cx="48" cy="28" r="6" fill="#facc15" />
            <circle cx="0" cy="4" r="44" fill={`url(#${uid}-body)`} stroke="#38bdf8" strokeWidth="2.8" />
            <path
              d="M -10 -28 L 8 -4 L -6 0 L 14 34 L -10 8 L 2 4 Z"
              fill="#fde047"
              stroke="#ffffff"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
          </g>
        );

      // 11. KUZAN / AOKIJI (Hie Hie no Mi - Crystalline Hex Ice)
      case 'aokiji_frost':
        return (
          <g>
            <path d="M 0 -46 L 0 -64 L 12 -58" fill="none" stroke="#bae6fd" strokeWidth="4" strokeLinecap="round" />
            <polygon
              points="0,-46 42,-20 42,26 0,50 -42,26 -42,-20"
              fill={`url(#${uid}-body)`}
              stroke="#e0f2fe"
              strokeWidth="3"
            />
            <path
              d="M 0 -46 L 0 50 M -42 -20 L 42 26 M 42 -20 L -42 26"
              stroke="#ffffff"
              strokeOpacity="0.55"
              strokeWidth="2"
            />
            <circle cx="0" cy="2" r="14" fill="none" stroke="#ffffff" strokeWidth="2.4" />
          </g>
        );

      // 12. SAKAZUKI / AKAINU (Magu Magu no Mi - Cracked Volcanic Magma)
      case 'akainu_magma':
        return (
          <g>
            <path d="M 0 -44 C 2 -62, 18 -64, 18 -50" fill="none" stroke="#fb923c" strokeWidth="4.8" strokeLinecap="round" />
            <circle cx="0" cy="4" r="46" fill="#1c0a09" stroke="#f97316" strokeWidth="3" />
            <path
              d="M -28 -22 C -12 -6, -6 10, -24 28 M 6 -34 C 0 -8, 18 4, 30 22 M -14 0 L 16 -8"
              fill="none"
              stroke="#ef4444"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <path
              d="M -28 -22 C -12 -6, -6 10, -24 28 M 6 -34 C 0 -8, 18 4, 30 22 M -14 0 L 16 -8"
              fill="none"
              stroke="#fde047"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </g>
        );

      // 13. BORSALINO / KIZARU (Pika Pika no Mi - Radiant 8-Star Photon)
      case 'kizaru_light':
        return (
          <g>
            <path d="M 0 -46 L 0 -64" stroke="#fef08a" strokeWidth="4.5" strokeLinecap="round" />
            <polygon
              points="0,-54 14,-14 54,0 14,14 0,54 -14,14 -54,0 -14,-14"
              fill="#fde047"
              fillOpacity="0.28"
              stroke="#fef08a"
              strokeWidth="2"
            />
            <circle cx="0" cy="2" r="40" fill={`url(#${uid}-body)`} stroke="#ffffff" strokeWidth="2.8" />
            <path
              d="M -18 -8 C -6 -22, 12 -14, 4 -2 C -2 6, -12 2, -8 -6"
              fill="none"
              stroke="#ffffff"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <circle cx="0" cy="2" r="10" fill="#ffffff" fillOpacity="0.7" />
          </g>
        );

      // 14. DOFLAMINGO (Ito Ito no Mi - String-Wrapped Pear Fruit)
      case 'doflamingo_string':
        return (
          <g>
            <path d="M 0 -48 C 4 -64, 22 -64, 18 -48" fill="none" stroke="#f472b6" strokeWidth="4.5" strokeLinecap="round" />
            <path
              d="M 0 -46 C 24 -44, 36 -18, 42 8 C 46 34, 26 50, 0 50 C -26 50, -46 34, -42 8 C -36 -18, -24 -44, 0 -46 Z"
              fill={`url(#${uid}-body)`}
              stroke="#fbcfe8"
              strokeWidth="2.8"
            />
            <path
              d="M -38 -4 L 38 14 M -34 22 L 36 -12 M -20 -32 L 24 36"
              stroke="#f43f5e"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <circle cx="0" cy="8" r="14" fill="none" stroke="#ffffff" strokeWidth="2.6" />
          </g>
        );

      // 15. LOKI ELBAF (Black Dragon Nidhoggr Forbidden Fruit)
      case 'loki_elbaf':
        return (
          <g>
            <polygon
              points="0,-58 14,-36 44,-40 28,-12 52,12 24,24 30,52 0,38 -30,52 -24,24 -52,12 -28,-12 -44,-40 -14,-36"
              fill="#3b0764"
              fillOpacity="0.55"
              stroke="#c084fc"
              strokeWidth="2.4"
            />
            <circle cx="0" cy="2" r="38" fill={`url(#${uid}-body)`} stroke="#a855f7" strokeWidth="3" />
            <path
              d="M 0 -24 L 0 28 M -18 -8 L 18 14 M 18 -8 L -18 14"
              stroke="#38bdf8"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </g>
        );

      // 16. ROBIN (Hana Hana no Mi - Blooming Flower Petals)
      case 'robin_bloom':
      case 'robin_pre_ts':
        return (
          <g>
            <path d="M 0 -46 L 0 -64" stroke="#f9a8d4" strokeWidth="4.2" strokeLinecap="round" />
            {[0, 60, 120, 180, 240, 300].map((deg) => (
              <ellipse
                key={deg}
                cx="0"
                cy="-22"
                rx="16"
                ry="26"
                transform={`rotate(${deg} 0 4)`}
                fill={accentHex}
                fillOpacity="0.45"
                stroke="#f9a8d4"
                strokeWidth="2"
              />
            ))}
            <circle cx="0" cy="4" r="22" fill={`url(#${uid}-body)`} stroke="#fdf2f8" strokeWidth="2.4" />
            <path
              d="M -10 0 C -4 -10, 10 -6, 6 6 C 2 12, -8 10, -6 2"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </g>
        );

      // 17. BOA HANCOCK (Mero Mero no Mi)
      case 'boa_empress':
        return (
          <g>
            <path d="M 0 -36 L 0 -58 C 12 -64, 22 -52, 12 -44" fill="none" stroke="#fb7185" strokeWidth="4.5" strokeLinecap="round" />
            <path
              d="M 0 46 C -32 28, -50 4, -44 -20 C -38 -40, -14 -42, 0 -22 C 14 -42, 38 -40, 44 -20 C 50 4, 32 28, 0 46 Z"
              fill={`url(#${uid}-body)`}
              stroke="#fbcfe8"
              strokeWidth="3"
            />
            <path
              d="M -22 -10 C -12 -22, 4 -16, -2 -2 M 22 -10 C 12 -22, -4 -16, 2 -2"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </g>
        );

      // 18. REMAINING DEVIL FRUITS (Big Mom, Sengoku, Katakuri, Fujitora, Magellan, Smoker, Brook)
      default:
        return (
          <g>
            <path
              d="M -2 -44 L -2 -62 M -2 -62 C 0 -74, 20 -74, 22 -58 C 22 -50, 10 -50, 10 -56"
              fill="none"
              stroke={secondaryHex}
              strokeWidth="5"
              strokeLinecap="round"
            />
            <circle
              cx="0"
              cy="4"
              r="46"
              fill={`url(#${uid}-body)`}
              stroke={accentHex}
              strokeWidth="3"
            />
            {/* Intricate Canonical Double-Spiral Devil Fruit Pattern */}
            <path
              d="M -26 -14 C -12 -30, 14 -24, 6 -6 C 2 4, -14 2, -10 -10"
              fill="none"
              stroke="#ffffff"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              d="M 22 -6 C 34 8, 22 30, 6 22 C -4 16, 0 2, 12 6"
              fill="none"
              stroke={secondaryHex}
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              d="M -24 18 C -12 10, -2 24, -14 34 C -24 38, -32 28, -22 22"
              fill="none"
              stroke="#fde047"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            {fighterId === 'fujitora_gravity' && (
              <ellipse
                cx="0"
                cy="4"
                rx="58"
                ry="16"
                transform="rotate(-18 0 4)"
                fill="none"
                stroke="#c084fc"
                strokeWidth="2.6"
              />
            )}
            {(fighterId === 'brook_soul' || fighterId === 'brook_pre_ts') && (
              <text x="28" y="-26" fill="#67e8f9" fontSize="18" fontWeight="900">
                ♪
              </text>
            )}
            {fighterId === 'magellan_venom' && (
              <>
                <circle cx="-16" cy="48" r="5" fill="#d946ef" />
                <circle cx="14" cy="52" r="4" fill="#c026d3" />
              </>
            )}
            {fighterId === 'smoker_white' && (
              <circle cx="-36" cy="24" r="14" fill="#e2e8f0" fillOpacity="0.4" />
            )}
          </g>
        );
    }
  };

  if (hasBlenderRender) {
    return (
      <div
        className={`relative flex items-center justify-center select-none ${
          isAwakenedGlow && !isCompact
            ? 'drop-shadow-[0_0_18px_rgba(251,191,36,0.55)]'
            : 'drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]'
        } ${className}`.trim()}
        aria-hidden="true"
      >
        {isApex && !isCompact && (
          <svg
            viewBox="-75 -82 150 164"
            className="pointer-events-none absolute inset-0 w-full h-full"
            aria-hidden="true"
          >
            <circle
              cx="0"
              cy="4"
              r="67"
              fill="none"
              stroke="#fde047"
              strokeOpacity="0.6"
              strokeWidth="2"
              strokeDasharray="4 6"
            />
          </svg>
        )}
        <img
          src={`/assets/devil_fruits/${fighterId}.png?v=bl1`}
          alt={fighterId}
          loading={size === 'lg' ? 'eager' : 'lazy'}
          decoding="async"
          draggable={false}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain pointer-events-none select-none"
        />
      </div>
    );
  }

  return (
    <svg
      viewBox="-75 -82 150 164"
      className={`select-none ${isAwakenedGlow && !isCompact ? 'drop-shadow-[0_0_18px_rgba(251,191,36,0.45)]' : ''} ${className}`.trim()}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`${uid}-body`} cx="35%" cy="32%" r="68%">
          <stop offset="0%" stopColor={secondaryHex} stopOpacity="0.95" />
          <stop offset="55%" stopColor={accentHex} stopOpacity="0.88" />
          <stop offset="100%" stopColor="#0b0f1d" stopOpacity="0.96" />
        </radialGradient>
      </defs>

      {isApex && !isCompact && (
        <circle
          cx="0"
          cy="4"
          r="64"
          fill="none"
          stroke="#fde047"
          strokeOpacity="0.55"
          strokeWidth="2"
          strokeDasharray="4 6"
        />
      )}

      {renderCanonFruitBody()}
    </svg>
  );
};

export default AnimeDevilFruitSvg;
