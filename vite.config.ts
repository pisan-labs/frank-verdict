import { defineConfig, type Plugin } from 'vite';
import { CSP } from './csp';

/** Adds the CSP meta tag to the built page only: the dev server injects inline styles. */
function cspMeta(): Plugin {
  return {
    name: 'csp-meta',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: (html) => html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`),
    },
  };
}

export default defineConfig({
  base: '/',
  plugins: [cspMeta()],
  assetsInclude: ['**/*.bin'],
  build: {
    outDir: 'dist',
    sourcemap: true,
    target: 'es2022',
    // The model and the font stay files of their own: the CSP allows no data: fetch.
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 700,
  },
});
