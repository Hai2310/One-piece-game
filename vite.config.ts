import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {execFileSync} from 'node:child_process';
import {defineConfig, loadEnv} from 'vite';

function getNodeModulePkg(id: string): string | null {
  const normalized = id.replace(/\\/g, '/');
  const nmIdx = normalized.lastIndexOf('/node_modules/');
  if (nmIdx === -1) return null;
  const sub = normalized.slice(nmIdx + '/node_modules/'.length);
  const parts = sub.split('/');
  if (parts[0]?.startsWith('@') && parts.length >= 2) {
    return `${parts[0]}/${parts[1]}`;
  }
  return parts[0] ?? null;
}

const VENDOR_THREE_PKGS = new Set([
  'three',
  'postprocessing',
  'three.quarks',
  'quarks.core',
  'meshline',
  'three-mesh-bvh',
  'three-subdivide',
  'camera-controls',
  'meshoptimizer',
  'maath',
  'yuka',
  'stats-gl',
]);

const VENDOR_TROIKA_PKGS = new Set([
  'troika-three-text',
  'troika-three-utils',
  'troika-worker-utils',
  'webgl-sdf-generator',
  'bidi-js',
]);

const VENDOR_MOTION_PKGS = new Set([
  'gsap',
  'motion',
  'motion-dom',
  'motion-utils',
  'framer-motion',
  'lenis',
  'sonner',
  'canvas-confetti',
  'html-to-image',
]);

const VENDOR_REACT_PKGS = new Set([
  'react',
  'react-dom',
  'scheduler',
  'lucide-react',
]);

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, import.meta.dirname, ['VITE_ORIGINAL_HEROES', 'ORIGINAL_HEROES']);
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'grandline-skill-guide',
        apply: 'build',
        generateBundle() {
          // This illustrated guide uses the canonical names and preview renders.
          if (env.ORIGINAL_HEROES === '1' || env.VITE_ORIGINAL_HEROES === '1') return;
          const source = execFileSync(process.execPath, ['--import', 'tsx', 'scripts/grandline-handbook.mjs'], {
            cwd: import.meta.dirname, encoding: 'utf8',
          });
          this.emitFile({type:'asset', fileName:'so-tay-chieu.html', source});
          this.emitFile({type:'asset', fileName:'lien-chieu.png',
            source:fs.readFileSync(path.resolve(import.meta.dirname, 'docs/GrandLine-LienChieu.png'))});
          this.emitFile({type:'asset', fileName:'chuy-thu-an.png',
            source:fs.readFileSync(path.resolve(import.meta.dirname, 'docs/GrandLine-Chuy-ThuAn.png'))});
          this.emitFile({type:'asset', fileName:'ky-nang-r2.png',
            source:fs.readFileSync(path.resolve(import.meta.dirname, 'docs/GrandLine-R2.png'))});
          this.emitFile({type:'asset', fileName:'combo-6x6.png',
            source:fs.readFileSync(path.resolve(import.meta.dirname, 'docs/GrandLine-Combo-6x6.png'))});
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    build: {
      chunkSizeWarningLimit: 1200,
      rolldownOptions: {
        output: {
          strictExecutionOrder: true,
          codeSplitting: {
            includeDependenciesRecursively: false,
            groups: [
              {
                name: 'vendor-rapier',
                test: (id: string) =>
                  getNodeModulePkg(id) === '@dimforge/rapier3d-compat',
              },
              {
                name: 'vendor-vrm',
                test: (id: string) =>
                  getNodeModulePkg(id)?.startsWith('@pixiv/three-vrm') ?? false,
              },
              {
                name: 'vendor-eztree',
                test: (id: string) =>
                  getNodeModulePkg(id) === '@dgreenheck/ez-tree',
              },
              {
                name: 'vendor-troika',
                test: (id: string) => {
                  const pkg = getNodeModulePkg(id);
                  return pkg !== null && VENDOR_TROIKA_PKGS.has(pkg);
                },
              },
              {
                name: 'vendor-three',
                test: (id: string) => {
                  const pkg = getNodeModulePkg(id);
                  return pkg !== null && VENDOR_THREE_PKGS.has(pkg);
                },
              },
              {
                name: 'vendor-firebase',
                test: (id: string) => {
                  const pkg = getNodeModulePkg(id);
                  return (
                    pkg === 'firebase' ||
                    (pkg !== null && pkg.startsWith('@firebase/'))
                  );
                },
              },
              {
                name: 'vendor-motion',
                test: (id: string) => {
                  const pkg = getNodeModulePkg(id);
                  return pkg !== null && VENDOR_MOTION_PKGS.has(pkg);
                },
              },
              {
                name: 'vendor-react',
                test: (id: string) => {
                  const pkg = getNodeModulePkg(id);
                  return pkg !== null && VENDOR_REACT_PKGS.has(pkg);
                },
              },
            ],
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
