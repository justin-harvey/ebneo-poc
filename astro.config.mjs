import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import react from '@astrojs/react';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize from 'rehype-sanitize';

// Reviews never contain code, but pasted lists and references are often indented, which
// markdown would otherwise turn into code blocks.
function noIndentedCode() {
  const data = this.data();
  (data.micromarkExtensions ??= []).push({ disable: { null: ['codeIndented'] } });
}

// Static output — deploys to Netlify as plain files (publish: dist).
// Sitemap is self-generated at src/pages/sitemap.xml.ts (the @astrojs/sitemap
// integration is incompatible with this Astro version), robots.txt points to it.
//
// The React integration powers only the /studio admin SPA, which renders
// client:only (no SSR) — so public pages stay pre-rendered HTML and no secret
// ships to the browser. The studio bundle reads the public anon key + magic-link
// session; RLS is the enforcement boundary.
export default defineConfig({
  site: 'https://ebneo.org',
  output: 'static',
  build: { format: 'directory' }, // /slug/ URLs, matching current WordPress paths
  compressHTML: true, // keep the spaces between inline elements (Astro 7 strips them by default)
  // Markdown comes from the CMS: parse any inline HTML, then keep only the standard safe
  // allow-list (formatting, tables, links, images). Order matters.
  markdown: {
    syntaxHighlight: false,
    processor: unified({
      remarkPlugins: [noIndentedCode],
      rehypePlugins: [rehypeRaw, rehypeSanitize],
    }),
  },
  integrations: [react()],
  // Keep the CSS prefixes older hospital browsers need (Astro 7 targets only the newest by default).
  vite: { build: { cssTarget: ['chrome87', 'edge88', 'firefox78', 'safari14', 'ios14'] } },
});
