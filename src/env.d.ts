declare module '*.bin?url' {
  const url: string;
  export default url;
}
declare module '*.wasm?url' {
  const url: string;
  export default url;
}
// Merges with the interface in lib/hw-theme.d.ts.
interface HintwiseGlobal {
  track?: (name: string, props?: Record<string, string | number | boolean>) => void;
}
