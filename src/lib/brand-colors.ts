// The document head and offline exporter both need literal colors from brand.css.
function swatches(css: string) {
  const colors: Record<string, string> = {};
  for (const [, role, hex] of css.matchAll(/--site-([\w-]+):\s*(#[\da-f]{6});/gi)) {
    if (role && hex) colors[role] = hex;
  }
  if (!colors.paper) throw new Error('Define --site-paper in both brand color schemes.');
  return colors;
}

export function brandColors(css: string) {
  const [day, night] = css.split(/@media\s*\(prefers-color-scheme:\s*dark\)/);
  if (!day || !night) throw new Error('Missing light or dark palette in brand.css.');
  const light = swatches(day);
  return { light, dark: { ...light, ...swatches(night) } };
}
