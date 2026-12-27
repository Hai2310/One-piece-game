import { SKIN_CATALOG } from '../../shared/economyCatalog';

type LoaderMod = typeof import('../game/UniversalAnimeModelLoader');
let loaderPromise: Promise<LoaderMod> | null = null;
const skinById = new Map(SKIN_CATALOG.map((s) => [s.id, s]));

function loader(): Promise<LoaderMod> {
  loaderPromise ??= import('../game/UniversalAnimeModelLoader');
  return loaderPromise;
}

/** Start downloading an outfit GLB into the loader cache so selecting it feels instant. */
export function prefetchSkinModels(skinIds: readonly string[], urgent = false): void {
  void loader()
    .then((mod) => {
      for (const id of skinIds) {
        if (id === 'skin_default') continue;
        const path = skinById.get(id)?.modelPath ?? mod.SKIN_OUTFIT_MODEL_PATHS?.[id];
        if (path) mod.prefetchModelUrlToCache(path, urgent);
      }
    })
    .catch(() => {});
}
