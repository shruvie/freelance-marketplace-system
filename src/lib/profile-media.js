import crypto from 'node:crypto';
import { getConfig, sign } from '@/lib/chat-attachments';

// Server-only: public profile images (photo, banner, project screenshots).
// The browser uploads straight to Cloudinary with signed fields; each user can
// only write into their own folder, and saved URLs must point there.

const KINDS = ['avatar', 'banner', 'project'];
const IMAGE_EXT = ['png', 'jpg', 'jpeg', 'gif', 'webp'];

function httpErr(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

const folderFor = (userId, kind) => `profile-media/${userId}/${kind}`;

/** Signed fields for one public image upload into the user's own folder. */
export function createProfileMediaUpload(userId, kind, fileName) {
  if (!KINDS.includes(kind)) throw httpErr('Unknown image type', 400);
  const ext = String(fileName || '').split('.').pop().toLowerCase();
  if (!IMAGE_EXT.includes(ext)) throw httpErr('Please choose a PNG, JPG, GIF or WebP image', 400);

  const { cloudName, apiKey, apiSecret } = getConfig();
  const params = {
    allowed_formats: 'png,jpg,jpeg,gif,webp',
    public_id: `${folderFor(userId, kind)}/${crypto.randomUUID()}`,
    timestamp: Math.floor(Date.now() / 1000),
  };
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    fields: { ...params, api_key: apiKey, signature: sign(params, apiSecret) },
  };
}

/** True when `url` is an image this user uploaded through createProfileMediaUpload. */
export function isOwnProfileMediaUrl(userId, url, kind) {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  if (!cloudName || typeof url !== 'string') return false;
  const prefix = `https://res.cloudinary.com/${cloudName}/image/upload/`;
  if (!url.startsWith(prefix)) return false;
  const rest = url.slice(prefix.length).replace(/^v\d+\//, '');
  const kinds = kind ? [kind] : KINDS;
  return kinds.some((k) => new RegExp(`^${folderFor(userId, k)}/[0-9a-f-]{36}\\.(png|jpe?g|gif|webp)$`).test(rest));
}
