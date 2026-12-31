import { defaultOgImage } from './og-image';
import { buildSeo, type Seo, type SeoImageInput, type SeoInput } from './seo';

export function pageSeo(input: Omit<SeoInput, 'image'> & { image?: SeoImageInput }): Seo {
  return buildSeo({ ...input, image: input.image ?? defaultOgImage(input.locale) });
}
