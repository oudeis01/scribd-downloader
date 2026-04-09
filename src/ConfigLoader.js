import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import ini from 'ini';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');

let configInstance = null;

export function loadConfig() {
  if (configInstance) {
    return configInstance;
  }

  const configPath = path.join(PROJECT_ROOT, 'config.ini');
  const fileContent = fs.readFileSync(configPath, 'utf-8');
  configInstance = ini.parse(fileContent);
  return configInstance;
}

export function getConfig() {
  const config = loadConfig();
  return {
    renderTime: parseInt(config.SCRIBD?.rendertime || '100', 10),
    outputDir: config.DIRECTORY?.output || 'output',
    useFilename: config.DIRECTORY?.filename || 'title'
  };
}