import { SCRIBD_DOMAIN, DOCUMENT_URL, EMBED_URL, toEmbedUrl, extractDocId } from './Regex.js';
import { download } from './ScribdDownloader.js';

export async function execute(url) {
  // Validate Scribd domain
  if (!SCRIBD_DOMAIN.test(url)) {
    throw new Error('Unsupported URL. Only Scribd documents are supported.');
  }
  
  // Check if it's a document or embed URL
  const isDocument = DOCUMENT_URL.test(url);
  const isEmbed = EMBED_URL.test(url);
  
  if (!isDocument && !isEmbed) {
    throw new Error('Invalid Scribd URL format. Expected document or embed URL.');
  }
  
  // Convert document URL to embed URL if needed
  let embedUrl = url;
  if (isDocument) {
    embedUrl = toEmbedUrl(url);
  }
  
  console.log(`Downloading from: ${embedUrl}`);
  
  // Download the document
  return await download(embedUrl);
}