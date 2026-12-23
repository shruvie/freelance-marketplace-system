import crypto from 'node:crypto';
import { getConfig, sign } from '@/lib/chat-attachments';

// Server-only: files a freelancer attaches to a milestone submission.
// The browser uploads straight to Cloudinary with signed fields into the freelancer's own
// folder under a random id; the resulting URL is saved on the submission like a link.

const IMAGE_EXT = ['png', 'jpg', 'jpeg', 'gif', 'webp'];
const FILE_EXT = [
  'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'csv', 'txt', 'md', 'json',
  'zip', 'fig', 'psd', 'ai', 'sketch', 'svg', 'mp4', 'mov',
];

function httpErr(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

/** Signed fields for one deliverable file upload. */
export function createDeliverableUpload(userId, fileName) {
  const ext = String(fileName || '').split('.').pop().toLowerCase();
  const isImage = IMAGE_EXT.includes(ext);
  if (!isImage && !FILE_EXT.includes(ext)) throw httpErr('This file type is not supported', 400);

  const { cloudName, apiKey, apiSecret } = getConfig();
  const params = {
    public_id: `milestone-deliverables/${userId}/${crypto.randomUUID()}${isImage ? '' : `.${ext}`}`,
    timestamp: Math.floor(Date.now() / 1000),
  };
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/${isImage ? 'image' : 'raw'}/upload`,
    fields: { ...params, api_key: apiKey, signature: sign(params, apiSecret) },
  };
}
