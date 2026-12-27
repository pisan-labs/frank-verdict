/**
 * The page's Content-Security-Policy, added to the built HTML as a <meta> tag
 * (vite.config.ts). What a meta tag cannot carry (frame-ancestors) is a header
 * in netlify.toml.
 *
 * - THEME_INIT_CSP: the HintWise theme snippet, inline at the top of <head>.
 * - FOOTER_STYLE_CSP: the <style> inside the HintWise footer's shadow root.
 * - 'wasm-unsafe-eval' lets the page run WebAssembly, which the model needs.
 *   It does not allow eval().
 * - blob: is a chosen photo, which the browser hands over as a blob address.
 */
export const THEME_INIT_CSP = "'sha256-GhyjaPQKUCt6Zif2GMbTG7M6cUY6iW77/obk7CBvquk='";
export const FOOTER_STYLE_CSP = "'sha256-4VDViIffTKl8oDDJg58VHCVBOHSQm7GPM7eZ1fAKuzc='";

export const CSP = [
  "default-src 'self'",
  `script-src 'self' 'wasm-unsafe-eval' ${THEME_INIT_CSP}`,
  `style-src 'self' ${FOOTER_STYLE_CSP}`,
  "img-src 'self' data: blob:",
  // auth.hintwise.org: the HintWise visit counter (public/hw-events.js).
  "connect-src 'self' https://auth.hintwise.org",
  "base-uri 'none'",
  "form-action 'none'",
  "object-src 'none'",
].join('; ');
