// Usage: npm run theme
const fs = require('node:fs');
const path = require('node:path');

const { buildTokensSource } = require('./theme/build-tokens');

const root = path.join(__dirname, '..');
const source = JSON.parse(fs.readFileSync(path.join(root, 'docs/estilos/tokens.json'), 'utf8'));
const target = path.join(root, 'src/theme/tokens.generated.ts');
fs.writeFileSync(target, buildTokensSource(source), 'utf8');
console.log(`Wrote ${path.relative(root, target)}`);
