import { createFileRoute } from '@tanstack/react-router';
import { cloudClipAccess, serveClip } from '@/lib/next-touch/media-playback.server';
import { cloudClipIntake, receiveClip } from '@/lib/next-touch/media-upload.server';

/** Private clip bytes, in and out, for the signed-in caller only; permission is checked again on every request. */
export const Route = createFileRoute('/api/media/$clipId')({
  server: {
    handlers: {
      GET: async ({ request, params }) => serveClip(request, params.clipId, cloudClipAccess()),
      PUT: async ({ request, params }) => receiveClip(request, params.clipId, cloudClipIntake()),
    },
  },
});
