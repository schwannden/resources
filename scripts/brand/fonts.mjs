import { readFileSync } from 'node:fs';
import fontverter from 'fontverter';
import * as hb from 'harfbuzzjs';

const root = 'node_modules/@fontsource-variable';

// Use the same local faces and unicode ranges as EditorialShell. Noto Serif TC
// spans many WOFF2 files, even within a two-character name.
function subsets(family, style) {
  const css = readFileSync(`${root}/${family}/${style}.css`, 'utf8');
  return css.match(/@font-face\s*\{[^}]+\}/g).map((rule) => {
    const file = rule.match(/url\(\.\/files\/([-\w]+\.woff2)\)/)[1];
    const ranges = [...rule.matchAll(/U\+([\dA-F]+)(?:-([\dA-F]+))?/gi)].map(
      ([, low, high = low]) => [parseInt(low, 16), parseInt(high, 16)],
    );
    return { family, file, rule, ranges };
  });
}

const faces = {
  en: subsets('newsreader', 'opsz'),
  italic: subsets('newsreader', 'opsz-italic'),
  ui: subsets('instrument-sans', 'wght'),
  'zh-TW': subsets('noto-serif-tc', 'wght'),
};

function pick(family, char) {
  const cp = char.codePointAt(0);
  const face = faces[family].findLast(({ ranges }) =>
    ranges.some(([start, end]) => start <= cp && cp <= end),
  );
  if (!face) throw new Error(`No ${family} font covers “${char}”. Review the lettering.`);
  return face;
}

const bytes = ({ family, file }) => readFileSync(`${root}/${family}/files/${file}`);
const fonts = new Map();

async function load(face) {
  if (!fonts.has(face)) {
    const data = await fontverter.convert(bytes(face), 'sfnt');
    // Copy the decoder's reused WASM memory before the next conversion.
    const blob = new hb.Blob(Uint8Array.from(data).buffer);
    fonts.set(face, new hb.Font(new hb.Face(blob)));
  }
  return fonts.get(face);
}

// Shape contiguous runs together to preserve kerning and ligatures. Convert
// the result to outlines so the SVG has no dependencies on installed fonts.
export async function lettering(text, family, size, weight, tracking = 0) {
  const runs = [];
  for (const char of text) {
    const face = pick(family, char);
    if (runs.at(-1)?.face !== face) runs.push({ face, value: '' });
    runs.at(-1).value += char;
  }
  let x = 0;
  const paths = [];
  for (const { face, value } of runs) {
    const font = await load(face);
    font.setVariations([new hb.Variation('wght', weight), new hb.Variation('opsz', size)]);
    const scale = size / font.face.upem;
    const buffer = new hb.Buffer();
    buffer.addText(value);
    buffer.guessSegmentProperties();
    hb.shape(font, buffer);
    for (const { codepoint, xAdvance, xOffset, yOffset } of buffer.getGlyphInfosAndPositions()) {
      if (!codepoint) throw new Error(`Missing glyph in “${value}” in ${face.file}`);
      const d = font.glyphToPath(codepoint).replace(/-?\d+\.\d+/g, (n) => String(Math.round(+n)));
      const offset = (x + xOffset * scale).toFixed(2);
      if (d)
        paths.push(
          `<path transform="translate(${offset} ${-yOffset * scale}) scale(${scale} ${-scale})" d="${d}"/>`,
        );
      x += xAdvance * scale + tracking;
    }
  }
  return { width: Math.ceil(x - tracking), paths: paths.join('') };
}

export function kitFonts(guide) {
  const used = new Set(fonts.keys());
  for (const char of new Set(guide.match(/[\p{Script=Han}，。、「」]/gu))) {
    used.add(pick('zh-TW', char));
  }
  const files = new Map();
  const css = [];
  for (const face of used) {
    files.set(face.file, bytes(face));
    files.set(`OFL-${face.family}.txt`, readFileSync(`${root}/${face.family}/LICENSE`));
    css.push(face.rule.replace('./files/', './'));
  }
  files.set('fonts.css', css.join('\n\n') + '\n');
  return files;
}
