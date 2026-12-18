// Vercel entry point. vercel.json sends every request to this function and
// carries the original route in __path so Express can match /, /health, etc.
const app = require('../src/app');

module.exports = (req, res) => {
  const rewrittenUrl = new URL(req.url, 'http://vercel.local');
  const originalPath = rewrittenUrl.searchParams.get('__path');

  if (originalPath) {
    rewrittenUrl.searchParams.delete('__path');
    req.url = `${originalPath}${rewrittenUrl.search}`;
  }

  return app(req, res);
};
