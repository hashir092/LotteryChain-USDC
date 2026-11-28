// Static asset Worker for the LotteryChain frontend.
// Serves the Vite build output; SPA fallback is handled by the `spa` flag
// in deploy.json, so client-side routes (/lottery, /account, …) resolve to index.html.
export default {
  async fetch(request, env) {
    return env.ASSETS.fetch(request);
  },
};
