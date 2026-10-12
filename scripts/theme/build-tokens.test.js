const fs = require('node:fs');
const path = require('node:path');

const { buildTokens, buildTokensSource } = require('./build-tokens');

const root = path.join(__dirname, '..', '..');
const source = JSON.parse(fs.readFileSync(path.join(root, 'docs/estilos/tokens.json'), 'utf8'));

describe('theme tokens', () => {
  const tokens = buildTokens(source);

  it('keeps both themes with the same color names', () => {
    expect(Object.keys(tokens.colors.dark)).toEqual(Object.keys(tokens.colors.light));
    expect(tokens.colors.light.bg).toBe('#f1f2f4');
    expect(tokens.colors.dark.bg).toBe('#141519');
  });

  it('resolves aliases inside the same theme', () => {
    expect(tokens.colors.light.key).toBe(tokens.colors.light.sheet);
    expect(tokens.colors.dark.accentFill).not.toMatch(/^\{/);
  });

  it('converts px and rem to numbers and em to absolute letter spacing', () => {
    expect(tokens.space.space4 ?? tokens.space['4']).toBe(16);
    expect(tokens.radius.pill).toBe(999);
    expect(tokens.fontSize.body).toBe(16);
    expect(tokens.text.heroSm).toEqual({
      fontFamily: 'SourceSans3_700Bold',
      fontSize: 40,
      lineHeight: 41.6,
      letterSpacing: -1.2,
    });
  });

  it('uses 48 dp touch targets on Android', () => {
    expect(tokens.layout.tap).toBe(48);
  });

  it('src/theme/tokens.generated.ts is up to date with tokens.json', () => {
    const committed = fs.readFileSync(path.join(root, 'src/theme/tokens.generated.ts'), 'utf8');
    expect(committed).toBe(buildTokensSource(source));
  });
});
