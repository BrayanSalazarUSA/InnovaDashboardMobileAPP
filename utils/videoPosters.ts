import { controlledMediaSource } from "./controlledTransport";
import { createVideoPlayer, type VideoThumbnail } from "expo-video";

// One decoder at a time, with a bounded cache; never play videos in the grid.
const cache = new Map<string, VideoThumbnail>();
const pending = new Map<string, Promise<VideoThumbnail | null>>();
let queue: Promise<unknown> = Promise.resolve();

export function getVideoPoster(uri: string): Promise<VideoThumbnail | null> {
  const cached = cache.get(uri);
  if (cached) return Promise.resolve(cached);
  const existing = pending.get(uri);
  if (existing) return existing;

  const job = queue.then(async () => {
    const player = createVideoPlayer(null);
    try {
      player.muted = true;
      await player.replaceAsync(controlledMediaSource(uri));
      const [poster] = await player.generateThumbnailsAsync(0, { maxWidth: 400, maxHeight: 400 });
      if (!poster) return null;
      cache.set(uri, poster);
      if (cache.size > 24) cache.delete(cache.keys().next().value!);
      return poster;
    } finally {
      player.release();
    }
  }).catch(() => null).finally(() => pending.delete(uri));
  pending.set(uri, job);
  queue = job;
  return job;
}
