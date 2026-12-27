import { sampleRoutes, type Destinations } from './regionProbe';

self.onmessage = async (e: MessageEvent<Destinations>) => {
  self.postMessage(await sampleRoutes(e.data));
};
