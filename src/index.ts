import { createApp } from './app.js';
import { config } from './config.js';
import { startIndexer } from './indexer/worker.js';

const app = createApp();

app.listen(config.port, () => {
  console.log(`splitshorty-backend listening on port ${config.port} [${config.nodeEnv}]`);
  startIndexer();
});
