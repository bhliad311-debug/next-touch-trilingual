import { createFileRoute } from '@tanstack/react-router';
import { cloudClipAccess, serveClip } from '@/lib/next-touch/media-playback.server';

/** Private clip bytes for the signed-in caller only; permission is checked again on every request. */
export const Route = createFileRoute('/api/media/$clipId')({
  server: {
    handlers: {
      GET: async ({ request, params }) => serveClip(request, params.clipId, cloudClipAccess()),
    },
  },
});
