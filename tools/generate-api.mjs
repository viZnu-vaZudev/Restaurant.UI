import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import openapiTS, { astToString } from 'openapi-typescript';

const args = process.argv.slice(2);
const check = args.includes('--check');
const inputPath = args.find((arg) => !arg.startsWith('--'));
const contracts = {
  foundation: { title: 'Foundation', script: 'generate:api' },
  saas: { title: 'SaaS', script: 'generate:saas-api' },
  menu: { title: 'Menu', script: 'generate:menu-api' },
  restaurant: { title: 'Restaurant Management', script: 'generate:restaurant-api' },
};
const contract = ['menu', 'restaurant', 'saas'].find((name) => args.includes('--' + name)) ?? 'foundation';
const { title, script } = contracts[contract];
const snapshot = inputPath
  ? pathToFileURL(resolve(inputPath))
  : new URL(`../contracts/${contract}-v1.openapi.json`, import.meta.url);
const outputPath = new URL(`../shared/${contract}-api.generated.ts`, import.meta.url);
const output = `// Generated from the Restaurant ${title} API v1 OpenAPI contract.\n`
  + `// Regenerate with npm run ${script}.\n\n`
  + astToString(await openapiTS(snapshot));

if (check) {
  if (readFileSync(outputPath, 'utf8') !== output) {
    throw new Error(`${outputPath.pathname} is out of date`);
  }
} else {
  writeFileSync(outputPath, output);
}
