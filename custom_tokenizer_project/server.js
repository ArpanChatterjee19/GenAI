import express from 'express';
import createApiRouter from './src/api.js';

const app = express();
app.use('/', createApiRouter());

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`✅ API running on port ${PORT}`);
});
