// Local entry point. On Vercel, api/index.js is used instead.
const app = require('./src/app');
const config = require('./src/config');
const logger = require('./src/logger');

app.listen(config.port, () => {
  logger.info('app.listening', { url: `http://localhost:${config.port}` });
});
