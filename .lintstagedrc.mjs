export default {
  '*.{astro,ts,tsx,js,mjs,cjs,css,json,md,yaml,yml}': 'prettier --write',
  '*.{astro,ts,tsx,js,mjs,cjs}': 'eslint --fix --no-warn-ignored',
};
