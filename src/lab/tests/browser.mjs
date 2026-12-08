// Compatibility entry point. The original browser workflow asserted controls that
// were intentionally replaced by the wired physical/schematic workbench; run the
// repaired acceptance suite instead of keeping obsolete assertions.
console.log('browser.mjs → repair-browser.mjs (repaired workbench acceptance)');
await import('./repair-browser.mjs');
