import { execute } from './App.js';
import { close, setHeadless } from './BrowserManager.js';

function parseArgs(argv) {
  const args = { headless: false, url: null };

  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--headless') {
      args.headless = true;
    } else if (!arg.startsWith('-')) {
      args.url = arg;
    }
  }
  return args;
}

async function main() {
  const { headless, url } = parseArgs(process.argv);

  if (!url) {
    console.error('Usage: npm start [--headless] <url>');
    console.error('Example: npm start https://www.scribd.com/document/123456789');
    console.error('         npm start --headless https://www.scribd.com/document/123456789');
    process.exit(1);
  }

  setHeadless(headless);
  console.log('=== Scribd Downloader ===');
  console.log(`URL: ${url}`);
  console.log(`Mode: ${headless ? 'headless' : 'browser'}`);
  console.log('');

  try {
    await execute(url);
    console.log('');
    console.log('Download complete!');
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  } finally {
    await close();
  }
}

main();
