export default {
  '*.{astro,ts,tsx,js,mjs,cjs}': ['eslint --fix --no-warn-ignored', 'prettier --write'],
  '*.{css,json,md,yaml,yml}': 'prettier --write',
};
