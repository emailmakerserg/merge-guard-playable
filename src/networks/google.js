// Google Ads (HTML5 playable in App campaigns): store navigation uses ExitApi.exit(),
// provided by the ad runtime environment.
export function createNetwork() {
  return {
    name: 'google',
    ready: () => Promise.resolve(),
    onVisibility: (fn) => document.addEventListener('visibilitychange', () => fn(!document.hidden)),
    openStore: () => window.ExitApi?.exit(),
    gameEnd: () => {},
  };
}
