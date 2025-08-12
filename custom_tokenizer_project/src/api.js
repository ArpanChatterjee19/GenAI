import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { BPETokenizer } from './tokenizer.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function createApiRouter(dataDir = null) {
  const router = express.Router();

  // Set data directory relative to the project root
  const resolvedDataDir = dataDir || path.join(__dirname, '..', 'data');
  const tokenizer = new BPETokenizer(resolvedDataDir);
  let isLoaded = false;

  // Middleware
  router.use(express.json({ limit: '10mb' }));
  router.use(express.urlencoded({ extended: true }));
  router.use(cors());

  // Request logging
  router.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
    next();
  });

  // Load tokenizer async
  (async () => {
    try {
      await tokenizer.load('vocab.json', 'merges.txt');
      isLoaded = true;
      console.log('✅ Tokenizer loaded successfully');
      console.log(`📁 Data directory: ${resolvedDataDir}`);
    } catch (error) {
      console.log('⚠️  Tokenizer not loaded:', error.message);
    }
  })();

  // Health check
  router.get('/health', (req, res) => {
    res.json({
      status: 'ok',
      tokenizer: isLoaded ? 'loaded' : 'not_loaded',
      dataDirectory: resolvedDataDir,
      timestamp: new Date().toISOString()
    });
  });

  router.get('/', (req, res) => {
    res.send(`<h1>Cool Tokenizer API</h1>
    <p>A fast, customizable BPE tokenizer with CLI & REST API for NLP and machine learning projects.</p>
    <p><a href="/docs">View API Documentation</a></p>
    <p><a href="https://www.postman.com/arpan-dev-19/workspace/cool-tokenizer/collection/36193219-b1efdf05-4dff-4aaa-b6d5-3f1bebddd316?action=share&source=copy-link&creator=36193219">Postman Collection</a></p>
    <p>Status: <a href="/health">Health Check</a></p>`);
  });

  // Stats
  router.get('/stats', (req, res) => {
    if (!isLoaded) {
      return res.status(503).json({ error: 'Tokenizer not loaded' });
    }
    try {
      res.json(tokenizer.getStats());
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // Encode
  router.post('/encode', (req, res) => {
    if (!isLoaded) return res.status(503).json({ error: 'Tokenizer not loaded' });
    const { text, addSpecial } = req.body;
    if (!text || typeof text !== 'string') {
      return res.status(400).json({ error: 'Text must be a string' });
    }
    try {
      const ids = tokenizer.encode(text, addSpecial);
      res.json({ text, ids, length: ids.length });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // Decode
  router.post('/decode', (req, res) => {
    if (!isLoaded) return res.status(503).json({ error: 'Tokenizer not loaded' });
    const { ids } = req.body;
    if (!Array.isArray(ids) || !ids.every(id => typeof id === 'number')) {
      return res.status(400).json({ error: 'IDs must be an array of numbers' });
    }
    try {
      const text = tokenizer.decode(ids);
      res.json({ ids, text, length: ids.length });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // Roundtrip
  router.post('/roundtrip', (req, res) => {
    if (!isLoaded) return res.status(503).json({ error: 'Tokenizer not loaded' });
    const { text } = req.body;
    if (!text || typeof text !== 'string') {
      return res.status(400).json({ error: 'Text must be a string' });
    }
    try {
      res.json(tokenizer.roundtrip(text, false));
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // Batch test
  router.post('/test', (req, res) => {
    if (!isLoaded) return res.status(503).json({ error: 'Tokenizer not loaded' });
    const { texts, verbose = false } = req.body;
    if (!Array.isArray(texts) || !texts.every(t => typeof t === 'string')) {
      return res.status(400).json({ error: 'Texts must be an array of strings' });
    }
    try {
      res.json(tokenizer.testRoundtrip(texts, verbose));
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // Train from text
  router.post('/train', async (req, res) => {
    const { corpus, maxMerges = 1000, minFreq = 2, specialTokens } = req.body;
    if (!corpus || typeof corpus !== 'string') {
      return res.status(400).json({ error: 'Corpus must be a string' });
    }
    try {
      await tokenizer.train(corpus, maxMerges, minFreq, specialTokens, msg => {
        console.log(`[API-TRAIN] ${msg}`);
      });
      await tokenizer.save('vocab.json', 'merges.txt');
      isLoaded = true;
      res.json({ success: true, stats: tokenizer.getStats() });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // Train from file
  router.post('/train-file', async (req, res) => {
    const { filename = 'corpus.txt', maxMerges = 1000, minFreq = 2, specialTokens } = req.body;
    try {
      await tokenizer.trainFromFile(filename, maxMerges, minFreq, specialTokens, msg => {
        console.log(`[API-TRAIN] ${msg}`);
      });
      await tokenizer.save('vocab.json', 'merges.txt');
      isLoaded = true;
      res.json({ success: true, stats: tokenizer.getStats() });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // Upload corpus
  router.post('/upload-corpus', async (req, res) => {
    const { filename = 'corpus.txt', content } = req.body;
    if (!content || typeof content !== 'string') {
      return res.status(400).json({ error: 'Content must be a string' });
    }
    try {
      const corpusPath = path.join(resolvedDataDir, filename);
      await tokenizer._ensureDataDir();
      const fs = await import('fs');
      await fs.promises.writeFile(corpusPath, content, 'utf8');
      res.json({ success: true, path: corpusPath });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // List files
  router.get('/files', async (req, res) => {
    try {
      const fs = await import('fs');
      const files = await fs.promises.readdir(resolvedDataDir);
      const fileDetails = await Promise.all(
        files.map(async f => {
          const filePath = path.join(resolvedDataDir, f);
          const stats = await fs.promises.stat(filePath);
          return { name: f, size: stats.size, modified: stats.mtime, isFile: stats.isFile() };
        })
      );
      res.json({ files: fileDetails.filter(f => f.isFile) });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // Reload tokenizer
  router.post('/reload', async (req, res) => {
    try {
      await tokenizer.load('vocab.json', 'merges.txt');
      isLoaded = true;
      res.json({ success: true, stats: tokenizer.getStats() });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // Docs
  router.get('/docs', (req, res) => {
    res.json({ title: 'BPE Tokenizer API', version: '1.0.0', endpoints: Object.keys(router.stack) });
  });

  // 404 handler
  router.use((req, res) => {
    res.status(404).json({ error: 'Endpoint not found' });
  });

  return router;
}

export default createApiRouter;
