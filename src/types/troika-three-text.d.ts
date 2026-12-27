declare module 'troika-three-text' {
  import * as THREE from 'three';

  export interface TroikaStyleRange {
    color?: number | string | THREE.Color | null;
    font?: string | null;
    size?: number | null;
    valign?: number | null;
  }

  export type TroikaStyleRanges = Record<number, TroikaStyleRange | null>;

  export interface TroikaTextRenderInfo {
    sdfTexture: THREE.Texture;
    sdfGlyphSize: number;
    sdfExponent: number;
    glyphBounds: Float32Array;
    glyphAtlasIndices: Float32Array;
    glyphColors?: Uint8Array;
    blockBounds: [number, number, number, number];
    visibleBounds: [number, number, number, number];
    ascender: number;
    descender: number;
    capHeight: number;
    xHeight: number;
    lineHeight: number;
    topBaseline: number;
  }

  export class Text extends THREE.Mesh {
    text: string;
    anchorX: number | 'left' | 'center' | 'right' | `${number}%`;
    anchorY:
      | number
      | 'top'
      | 'top-baseline'
      | 'top-cap'
      | 'top-ex'
      | 'middle'
      | 'bottom-baseline'
      | 'bottom'
      | `${number}%`;
    curveRadius: number;
    direction: 'auto' | 'ltr' | 'rtl';
    font: string | null;
    unicodeFontsURL: string | null;
    fontSize: number;
    fontWeight: number | 'normal' | 'bold';
    fontStyle: 'normal' | 'italic';
    lang: string | null;
    letterSpacing: number;
    lineHeight: number | 'normal';
    maxWidth: number;
    overflowWrap: 'normal' | 'break-word';
    textAlign: 'left' | 'right' | 'center' | 'justify';
    textIndent: number;
    whiteSpace: 'normal' | 'nowrap';
    color: number | string | THREE.Color | null;
    styleRanges: TroikaStyleRanges | null;
    outlineWidth: number | `${number}%`;
    outlineColor: number | string | THREE.Color;
    outlineOpacity: number;
    outlineBlur: number | `${number}%`;
    outlineOffsetX: number | `${number}%`;
    outlineOffsetY: number | `${number}%`;
    strokeWidth: number | `${number}%`;
    strokeColor: number | string | THREE.Color;
    strokeOpacity: number;
    fillOpacity: number;
    depthOffset: number;
    clipRect: [number, number, number, number] | null;
    orientation: string;
    glyphGeometryDetail: number;
    sdfGlyphSize: number | null;
    gpuAccelerateSDF: boolean;
    debugSDF: boolean;
    readonly textRenderInfo: TroikaTextRenderInfo | null;

    constructor();
    sync(callback?: (error?: Error) => void): void;
    dispose(): void;
  }

  export interface TextRenderInfoArgs {
    text: string;
    font?: string | null;
    fontSize?: number;
    fontWeight?: number | 'normal' | 'bold';
    fontStyle?: 'normal' | 'italic';
    lang?: string | null;
    letterSpacing?: number;
    lineHeight?: number | 'normal';
    maxWidth?: number;
    direction?: 'auto' | 'ltr' | 'rtl';
    textAlign?: 'left' | 'right' | 'center' | 'justify';
    whiteSpace?: 'normal' | 'nowrap';
    overflowWrap?: 'normal' | 'break-word';
    anchorX?: number | string;
    anchorY?: number | string;
    color?: number | string | THREE.Color | null;
    styleRanges?: TroikaStyleRanges | null;
    sdfGlyphSize?: number | null;
    gpuAccelerateSDF?: boolean;
    unicodeFontsURL?: string | null;
  }

  export function getTextRenderInfo(
    args: TextRenderInfoArgs,
    callback: (textRenderInfo: TroikaTextRenderInfo | null, error?: Error) => void
  ): void;

  export function preloadFont(
    options: {
      font?: string | null;
      characters?: string | string[];
      sdfGlyphSize?: number;
      lang?: string;
    },
    callback?: (textRenderInfo: TroikaTextRenderInfo | null, error?: Error) => void
  ): void;

  export function configureTextBuilder(config: {
    defaultFontURL?: string | null;
    unicodeFontsURL?: string | null;
    sdfGlyphSize?: number;
    sdfMargin?: number;
    sdfExponent?: number;
    textureWidth?: number;
    useWorker?: boolean;
  }): void;
}
