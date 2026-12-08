// Build for browsers and the showcase. Inside the showcase, "store" posts a message to the parent page;
// when opened standalone, it opens the URL in a new tab.
// Adapter contract (shared across all networks):
//   ready() -> Promise — environment is ready to display the ad
//   onVisibility(fn(visible)) — ad is hidden or visible again
//   openStore() — install CTA pressed
//   gameEnd() — gameplay has ended
export function createNetwork({ storeUrl }) {
  const embedded = window.parent !== window;
  const tell = (type) => window.parent.postMessage({ source: 'merge-guard', type }, '*');
  return {
    name: 'preview',
    ready: () => Promise.resolve(),
    onVisibility: (fn) => document.addEventListener('visibilitychange', () => fn(!document.hidden)),
    openStore: () => (embedded ? tell('cta') : window.open(storeUrl, '_blank')),
    gameEnd: () => embedded && tell('end'),
  };
}
