import crypto from 'node:crypto';

// Server-only: chat files are stored privately in Cloudinary and read through expiring signed links.

const IMAGE_EXT = ['png', 'jpg', 'jpeg', 'gif', 'webp'];
const FILE_EXT = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'csv', 'txt', 'zip'];
const LINK_WINDOW_SECONDS = 1800;

function httpErr(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

export function getConfig() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) throw httpErr('File uploads are not configured on the server', 500);
  return { cloudName, apiKey, apiSecret };
}

export function sign(params, apiSecret) {
  const payload = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&');
  return crypto.createHash('sha1').update(payload + apiSecret).digest('hex');
}

const extensionOf = (name) => String(name || '').split('.').pop().toLowerCase();

const folderFor = (conversationId) => `project-chat/${conversationId}/`;

/** Signed fields that let the browser upload one file straight to Cloudinary. */
export function createChatUpload(conversationId, fileName) {
  const ext = extensionOf(fileName);
  const isImage = IMAGE_EXT.includes(ext);
  if (!isImage && !FILE_EXT.includes(ext)) throw httpErr('This file type is not supported', 400);

  const { cloudName, apiKey, apiSecret } = getConfig();
  const resourceType = isImage ? 'image' : 'raw';
  const params = {
    public_id: `${folderFor(conversationId)}${crypto.randomUUID()}${isImage ? '' : `.${ext}`}`,
    timestamp: Math.floor(Date.now() / 1000),
    type: 'private',
  };
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`,
    fields: { ...params, api_key: apiKey, signature: sign(params, apiSecret) },
  };
}

/** Validates an uploaded file reference before it is saved on a message. */
export function normalizeChatAttachment(conversationId, raw) {
  const name = String(raw?.name || '').trim().slice(-200);
  const publicId = String(raw?.public_id || '');
  const ext = extensionOf(name);
  const isImage = IMAGE_EXT.includes(ext);
  const folder = folderFor(conversationId);
  const fileId = publicId.slice(folder.length);
  if (
    !name ||
    (!isImage && !FILE_EXT.includes(ext)) ||
    !publicId.startsWith(folder) ||
    !(isImage ? /^[0-9a-f-]{36}$/ : /^[0-9a-f-]{36}\.[a-z]+$/).test(fileId)
  ) {
    throw httpErr('Invalid attachment', 400);
  }
  return { name, publicId, isImage, format: ext === 'jpeg' ? 'jpg' : ext, size: Number(raw.size) || 0 };
}

/** Public shape of a stored attachment. The link stays stable within a window so polling does not reload images. */
export function serializeChatAttachment(att) {
  const { cloudName, apiKey, apiSecret } = getConfig();
  const timestamp = Math.floor(Date.now() / 1000 / LINK_WINDOW_SECONDS) * LINK_WINDOW_SECONDS;
  const params = {
    expires_at: timestamp + LINK_WINDOW_SECONDS * 2,
    public_id: att.publicId,
    timestamp,
    type: 'private',
    ...(att.isImage ? { format: att.format } : {}),
  };
  const query = new URLSearchParams({ ...params, api_key: apiKey, signature: sign(params, apiSecret) });
  return {
    name: att.name,
    size: att.size,
    isImage: att.isImage,
    url: `https://api.cloudinary.com/v1_1/${cloudName}/${att.isImage ? 'image' : 'raw'}/download?${query}`,
  };
}

// Text stored for a file sent without a message, so inbox previews and notifications stay readable
export const attachmentOnlyText = (name) => `Sent a file: ${name}`;

/** Attachment fields of a `messages` row, shared by the project discussion and direct threads. */
export function readMessageAttachments(row) {
  let stored = [];
  try {
    stored = JSON.parse(row.attachments || '[]');
  } catch {}
  return {
    attachments: stored.map(serializeChatAttachment),
    isFileOnly: stored.length > 0 && row.message === attachmentOnlyText(stored[0].name),
  };
}
