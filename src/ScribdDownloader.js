import fs from 'fs';
import path from 'path';
import cliProgress from 'cli-progress';
import sanitizeFilename from 'sanitize-filename';
import { getPage, generatePDF, closePage } from './BrowserManager.js';
import { getConfig } from './ConfigLoader.js';
import { extractDocId } from './Regex.js';

const MAX_SCROLL_TIMEOUT = 300000; // 5 minutes

export async function download(url) {
  const config = getConfig();
  const docId = extractDocId(url);

  // Get page from BrowserManager
  const page = await getPage(url);

  try {
    // Step 1: Remove cookie dialog and custom opt-in dialog
    await page.evaluate(() => {
      const cookieBanner = document.querySelector('[aria-label="Cookie Consent Banner"]');
      if (cookieBanner) cookieBanner.remove();
      const customOptIn = document.querySelector('div.customOptInDialog');
      if (customOptIn) customOptIn.remove();
    });

    // Step 2: Scroll to load all pages (Node-side loop for real-time progress)
    const scrollInfo = await page.evaluate(() => {
      const container = document.querySelector('div.document_scroller');
      if (!container) return null;
      return {
        clientHeight: container.clientHeight,
        scrollHeight: container.scrollHeight,
      };
    });

    if (!scrollInfo) {
      throw new Error('Scroll container not found');
    }

    const totalSteps = Math.ceil(scrollInfo.scrollHeight / scrollInfo.clientHeight);
    const scrollBar = new cliProgress.SingleBar({
      format: 'Scrolling |{bar}| {value}/{total} steps ({percentage}%) | ETA: {eta}s',
      clearOnComplete: true,
    }, cliProgress.Presets.shades_classic);
    scrollBar.start(totalSteps, 0);

    const startTime = Date.now();
    let stagnantCount = 0;
    let prevScrollTop = 0;

    for (let step = 0; step < totalSteps; step++) {
      if (Date.now() - startTime > MAX_SCROLL_TIMEOUT) {
        console.log('\nScroll timeout reached');
        break;
      }

      const state = await page.evaluate(() => {
        const container = document.querySelector('div.document_scroller');
        if (!container) return { done: true, scrollTop: 0, scrollHeight: 0 };
        container.scrollTop += container.clientHeight;
        return {
          scrollTop: container.scrollTop,
          scrollHeight: container.scrollHeight,
        };
      });

      // Recalculate total if scrollHeight changed
      const currentTotal = Math.ceil(state.scrollHeight / scrollInfo.clientHeight);
      if (currentTotal > totalSteps) {
        scrollBar.setTotal(currentTotal);
      }

      scrollBar.update(step + 1);

      if (state.scrollTop === prevScrollTop) {
        stagnantCount++;
        if (stagnantCount >= 3) break;
      } else {
        stagnantCount = 0;
      }
      prevScrollTop = state.scrollTop;

      if (state.scrollTop + scrollInfo.clientHeight >= state.scrollHeight) break;

      await new Promise(r => setTimeout(r, config.renderTime));
    }

    scrollBar.stop();

    // Step 3: Remove margins from page containers
    await page.evaluate(() => {
      document.querySelectorAll('div.outer_page_container div[id^="outer_page_"]').forEach(el => {
        el.style.margin = '0';
        el.style.padding = '0';
      });
    });

    // Step 4: Collect title + page count + dimensions
    const { title, pages } = await page.evaluate(() => {
      const linkEl = document.querySelector('div.mobile_overlay a');
      const title = linkEl ? decodeURIComponent(linkEl.href.split('/').pop().trim()) : null;
      const pageEls = document.querySelectorAll('div.outer_page_container div[id^="outer_page_"]');
      const pages = [];
      pageEls.forEach(el => {
        const s = window.getComputedStyle(el);
        pages.push({
          id: el.id,
          width: parseInt(s.width, 10),
          height: parseInt(s.height, 10),
        });
      });
      return { title, pages };
    });

    const pageCount = pages.length;
    console.log(`Title: ${title || 'unknown'}`);
    console.log(`Pages: ${pageCount}`);

    // Step 5: Flatten DOM
    await page.evaluate(() => {
      const pageContainer = document.querySelector('div.outer_page_container');
      if (!pageContainer) return;
      const pageElements = [...pageContainer.children];
      while (document.body.firstChild) {
        document.body.removeChild(document.body.firstChild);
      }
      pageElements.forEach(el => document.body.appendChild(el));
      document.body.style.margin = '0';
      document.body.style.padding = '0';
    });

    // Step 6: Generate PDF
    let outputFilename;
    if (config.useFilename === 'title' && title) {
      outputFilename = sanitizeFilename(title);
    } else {
      outputFilename = docId;
    }

    const outputDir = path.resolve(process.cwd(), config.outputDir);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const uniqueDimensions = new Set();
    pages.forEach(p => uniqueDimensions.add(`${p.width}x${p.height}`));

    if (uniqueDimensions.size === 1) {
      const { width, height } = pages[0];
      const pdfPath = path.join(outputDir, `${outputFilename}.pdf`);
      console.log(`Generating PDF (${pageCount} pages, ${width}x${height})...`);

      const pdfBar = new cliProgress.SingleBar({
        format: `PDF |{bar}| Generating... (this may take a while)`,
        clearOnComplete: true,
      }, cliProgress.Presets.shades_classic);
      pdfBar.start(1, 0);

      await generatePDF(page, pdfPath, {
        width: `${width}px`,
        height: `${height}px`,
      });

      pdfBar.update(1);
      pdfBar.stop();
      console.log(`Generated: ${pdfPath} (${(fs.statSync(pdfPath).size / 1024 / 1024).toFixed(1)} MB)`);
    } else {
      const dimensionGroups = {};
      pages.forEach(p => {
        const key = `${p.width}x${p.height}`;
        if (!dimensionGroups[key]) dimensionGroups[key] = [];
        dimensionGroups[key].push(p);
      });

      console.log(`Found ${uniqueDimensions.size} page sizes, generating PDFs...`);
      const groupBar = new cliProgress.SingleBar({
        format: 'PDF groups |{bar}| {value}/{total}',
        clearOnComplete: true,
      }, cliProgress.Presets.shades_classic);
      groupBar.start(Object.keys(dimensionGroups).length, 0);

      let i = 0;
      for (const [dim, groupPages] of Object.entries(dimensionGroups)) {
        const [width, height] = dim.split('x');
        const pdfPath = path.join(outputDir, `${outputFilename}_${i}.pdf`);
        await generatePDF(page, pdfPath, {
          width: `${width}px`,
          height: `${height}px`,
        });
        i++;
        groupBar.update(i);
      }
      groupBar.stop();
      console.log(`Generated ${i} PDF files`);
    }

    return { success: true, pageCount, title, docId };

  } finally {
    await closePage(page);
  }
}
