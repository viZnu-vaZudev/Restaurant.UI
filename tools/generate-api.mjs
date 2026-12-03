import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import openapiTS, { astToString } from 'openapi-typescript';

const args = process.argv.slice(2);
const check = args.includes('--check');
const inputPath = args.find((arg) => arg !== '--check');
const snapshot = inputPath
  ? pathToFileURL(resolve(inputPath))
  : new URL('../contracts/foundation-v1.openapi.json', import.meta.url);
const outputPath = new URL('../shared/foundation-api.generated.ts', import.meta.url);
const output = '// Generated from the Restaurant Foundation API v1 OpenAPI contract.\n'
  + '// Regenerate with npm run generate:api.\n\n'
  + astToString(await openapiTS(snapshot));

if (check) {
  if (readFileSync(outputPath, 'utf8') !== output) {
    throw new Error(`${outputPath.pathname} is out of date`);
  }
} else {
  writeFileSync(outputPath, output);
}
