// Page wording for the templates. pages.json is written by materialize-pages.mjs at build time.
import changes from './pages.json';
import { pageContent } from '../lib/pages.mjs';

export const pageText = (key: string, vars: Record<string, string | number> = {}): Record<string, any> =>
  pageContent(key, (changes as Record<string, Record<string, string>>)[key], vars);
