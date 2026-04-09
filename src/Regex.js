// URL pattern constants for Scribd
export const SCRIBD_DOMAIN = /^https:\/\/www\.scribd\.com/;
export const DOCUMENT_URL = /^https:\/\/www\.scribd\.com\/(document|doc|presentation)\/([0-9]+)/;
export const EMBED_URL = /^https:\/\/www\.scribd\.com\/embeds\/([0-9]+)/;

// Extract document ID from URL
export function extractDocId(url) {
  const docMatch = url.match(DOCUMENT_URL);
  if (docMatch) {
    return docMatch[2];
  }
  const embedMatch = url.match(EMBED_URL);
  if (embedMatch) {
    return embedMatch[1];
  }
  return null;
}

// Convert document URL to embed URL
export function toEmbedUrl(url) {
  const docId = extractDocId(url);
  if (!docId) {
    return null;
  }
  return `https://www.scribd.com/embeds/${docId}/content`;
}