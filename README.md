# scribd-downloader

Scribd public-domain document downloader. Given a Scribd document URL, it opens the embed page in a headless Chromium browser, scrolls through all pages to trigger lazy loading, and generates a PDF preserving the original page dimensions.

## Requirements

- Node.js 18+
- npm

## Installation

```bash
git clone https://github.com/<your-username>/scribd-downloader.git
cd scribd-downloader
npm install
npx playwright install chromium
```

`npx playwright install chromium` downloads the Chromium binary used by Playwright. This is a one-time step.

## Usage

```bash
# Browser visible (default) — watch the automation in a Chromium window
npm start <scribd-url>

# Headless mode — no browser window, runs in background
npm start --headless <scribd-url>
```

### Examples

```bash
npm start https://www.scribd.com/document/651099371/Some-Document-Title
npm start --headless https://www.scribd.com/document/651099371/Some-Document-Title
```

The URL can be either a document page or an embed URL:

- `https://www.scribd.com/document/<id>/<slug>` — converted to embed URL automatically
- `https://www.scribd.com/embeds/<id>/content` — used directly

## Configuration

Edit `config.ini` in the project root:

```ini
[SCRIBD]
rendertime=100

[DIRECTORY]
output=output
filename=title
```

| Key | Description | Default |
|-----|-------------|---------|
| `SCRIBD.rendertime` | Milliseconds between each scroll step. Lower = faster but may miss lazy-loaded content on slow connections. | `100` |
| `DIRECTORY.output` | Output directory for generated PDFs. Created automatically. | `output` |
| `DIRECTORY.filename` | PDF filename source: `title` uses the document title, any other value uses the document ID. | `title` |

## Output

PDFs are saved to the `output/` directory (or whatever `DIRECTORY.output` is set to). Filenames are sanitized versions of the document title (or the document ID if `filename` is not `title`).

## How It Works

1. Opens the Scribd embed page in Chromium via Playwright
2. Removes cookie consent dialogs
3. Scrolls through the entire document to trigger lazy loading of all pages
4. Extracts page dimensions and document title from the DOM
5. Flattens the DOM hierarchy (Scribd wraps pages in zero-height containers with `overflow:auto`)
6. Calls Chromium's `page.pdf()` to generate a PDF with the original page dimensions

## Limitations

- Only works with publicly accessible Scribd documents (no login/authentication)
- The generated PDF contains rendered page images, not a selectable text layer. For OCR, post-process with tools like [OCRmyPDF](https://github.com/ocrmypdf/OCRmyPDF) or [marker](https://github.com/VikParuchuri/marker).

## License

GPL-3.0-or-later
