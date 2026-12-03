import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import openapiTS, { astToString } from 'openapi-typescript';

const args = process.argv.slice(2);
const check = args.includes('--check');
const saas = args.includes('--saas');
const inputPath = args.find((arg) => !arg.startsWith('--'));
const contract = saas ? 'saas' : 'foundation';
const snapshot = inputPath
  ? pathToFileURL(resolve(inputPath))
  : new URL(`../contracts/${contract}-v1.openapi.json`, import.meta.url);
const outputPath = new URL(`../shared/${contract}-api.generated.ts`, import.meta.url);
const output = saas
  ? '// Generated from the Restaurant SaaS API v1 OpenAPI contract.\n'
    + '// Regenerate with npm run generate:saas-api.\n\n'
    + astToString(await openapiTS(snapshot))
  : '// Generated from the Restaurant Foundation API v1 OpenAPI contract.\n'
    + '// Regenerate with npm run generate:api.\n\n'
    + astToString(await openapiTS(snapshot));

if (check) {
  if (readFileSync(outputPath, 'utf8') !== output) {
    throw new Error(`${outputPath.pathname} is out of date`);
  }
} else {
  writeFileSync(outputPath, output);
}
