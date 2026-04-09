import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

let browserInstance = null;
let headless = false;

export function setHeadless(value) {
  headless = value;
}

export async function launchBrowser() {
  if (browserInstance && browserInstance.isConnected()) {
    return browserInstance;
  }
  browserInstance = await chromium.launch({
    headless
  });
  return browserInstance;
}

export async function getBrowser() {
  if (!browserInstance || !browserInstance.isConnected()) {
    await launchBrowser();
  }
  return browserInstance;
}

export async function getPage(url) {
  const browser = await getBrowser();
  const context = await browser.newContext({
    viewport: { width: 1000, height: 1200 }
  });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: 'load' });
  return page;
}

export async function generatePDF(page, pdfPath, options = {}) {
  const dir = path.dirname(pdfPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  await page.pdf({
    path: pdfPath,
    printBackground: true,
    timeout: 0,
    ...options
  });
  return pdfPath;
}

export async function close() {
  if (browserInstance) {
    try {
      await browserInstance.close();
    } catch (err) {
      console.error('Error closing browser:', err.message);
    } finally {
      browserInstance = null;
    }
  }
}

export async function closePage(page) {
  if (page) {
    try {
      await page.close();
    } catch (err) {
      // Ignore close errors
    }
  }
}