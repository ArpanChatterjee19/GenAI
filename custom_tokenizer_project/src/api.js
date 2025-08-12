import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { BPETokenizer } from './tokenizer.js';

// ES6 module equivalent of __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class TokenizerAPI {
  constructor(dataDir = null) {
    this.app = express();
    // Set data directory relative to the project root
    this.dataDir = dataDir || path.join(__dirname, '..', 'data');
    this.tokenizer = new BPETokenizer(this.dataDir);
    this.isLoaded = false;
    
    this.setupMiddleware();
    this.setupRoutes();
    this.loadTokenizer();
  }

  setupMiddleware() {
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true }));
    this.app.use(cors());
    
    // Request logging
    this.app.use((req, res, next) => {
      console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
      next();
    });
  }

  async loadTokenizer() {
    try {
      await this.tokenizer.load('vocab.json', 'merges.txt');
      this.isLoaded = true;
      console.log('✅ Tokenizer loaded successfully');
      console.log(`📁 Data directory: ${this.dataDir}`);
    } catch (error) {
      console.log('⚠️  Tokenizer not loaded:', error.message);
      console.log('💡 Train the tokenizer first or ensure vocab.json and merges.txt exist in data/ directory');
      console.log(`📁 Expected data directory: ${this.dataDir}`);
    }
  }

  setupRoutes() {
    // Health check
    this.app.get('/health', (req, res) => {
      res.json({
        status: 'ok',
        tokenizer: this.isLoaded ? 'loaded' : 'not_loaded',
        dataDirectory: this.dataDir,
        timestamp: new Date().toISOString()
      });
    });

    // Get tokenizer stats
    this.app.get('/stats', (req, res) => {
      if (!this.isLoaded) {
        return res.status(503).json({ 
          error: 'Tokenizer not loaded',
          dataDirectory: this.dataDir
        });
      }
      
      try {
        const stats = this.tokenizer.getStats();
        res.json(stats);
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
    });

    // Encode text
    this.app.post('/encode', (req, res) => {
      if (!this.isLoaded) {
        return res.status(503).json({ 
          error: 'Tokenizer not loaded. Train the tokenizer first.',
          dataDirectory: this.dataDir
        });
      }

      const { text, addSpecial } = req.body;
      
      if (!text || typeof text !== 'string') {
        return res.status(400).json({ error: 'Text is required and must be a string' });
      }

      try {
        const ids = this.tokenizer.encode(text, addSpecial);
        res.json({
          text,
          ids,
          length: ids.length
        });
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
    });

    // Decode token IDs
    this.app.post('/decode', (req, res) => {
      if (!this.isLoaded) {
        return res.status(503).json({ 
          error: 'Tokenizer not loaded. Train the tokenizer first.',
          dataDirectory: this.dataDir
        });
      }

      const { ids } = req.body;
      
      if (!Array.isArray(ids) || !ids.every(id => typeof id === 'number')) {
        return res.status(400).json({ error: 'IDs must be an array of numbers' });
      }

      try {
        const text = this.tokenizer.decode(ids);
        res.json({
          ids,
          text,
          length: ids.length
        });
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
    });

    // Roundtrip test
    this.app.post('/roundtrip', (req, res) => {
      if (!this.isLoaded) {
        return res.status(503).json({ 
          error: 'Tokenizer not loaded. Train the tokenizer first.',
          dataDirectory: this.dataDir
        });
      }

      const { text } = req.body;
      
      if (!text || typeof text !== 'string') {
        return res.status(400).json({ error: 'Text is required and must be a string' });
      }

      try {
        const result = this.tokenizer.roundtrip(text, false);
        res.json(result);
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
    });

    // Batch roundtrip tests
    this.app.post('/test', (req, res) => {
      if (!this.isLoaded) {
        return res.status(503).json({ 
          error: 'Tokenizer not loaded. Train the tokenizer first.',
          dataDirectory: this.dataDir
        });
      }

      const { texts, verbose = false } = req.body;
      
      if (!Array.isArray(texts) || !texts.every(text => typeof text === 'string')) {
        return res.status(400).json({ error: 'Texts must be an array of strings' });
      }

      try {
        const summary = this.tokenizer.testRoundtrip(texts, verbose);
        res.json(summary);
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
    });

    // Train tokenizer with corpus text
    this.app.post('/train', async (req, res) => {
      const { corpus, maxMerges = 1000, minFreq = 2, specialTokens } = req.body;
      
      if (!corpus || typeof corpus !== 'string') {
        return res.status(400).json({ error: 'Corpus is required and must be a string' });
      }

      try {
        console.log('🏋️  Starting training via API...');
        console.log(`📁 Data directory: ${this.dataDir}`);
        
        const progressCallback = (message) => {
          console.log(`[API-TRAIN] ${message}`);
        };

        // Train the tokenizer
        await this.tokenizer.train(corpus, maxMerges, minFreq, specialTokens, progressCallback);
        
        // Save to data directory
        await this.tokenizer.save('vocab.json', 'merges.txt');
        
        this.isLoaded = true;
        
        const stats = this.tokenizer.getStats();
        
        res.json({
          success: true,
          message: 'Training completed successfully',
          dataDirectory: this.dataDir,
          stats
        });
        
        console.log('✅ API training completed');
        console.log(`💾 Files saved to: ${this.dataDir}`);
        
      } catch (error) {
        console.error('❌ API training failed:', error.message);
        res.status(500).json({ error: error.message });
      }
    });

    // Train from corpus file in data directory
    this.app.post('/train-file', async (req, res) => {
      const { filename = 'corpus.txt', maxMerges = 1000, minFreq = 2, specialTokens } = req.body;
      
      if (!filename || typeof filename !== 'string') {
        return res.status(400).json({ error: 'Filename is required' });
      }

      try {
        console.log(`🏋️  Training from file: ${filename}`);
        console.log(`📁 Data directory: ${this.dataDir}`);
        
        const progressCallback = (message) => {
          console.log(`[API-TRAIN] ${message}`);
        };

        // Use the tokenizer's trainFromFile method which handles data directory paths
        await this.tokenizer.trainFromFile(filename, maxMerges, minFreq, specialTokens, progressCallback);
        
        // Save to data directory
        await this.tokenizer.save('vocab.json', 'merges.txt');
        
        this.isLoaded = true;
        
        const stats = this.tokenizer.getStats();
        
        res.json({
          success: true,
          message: `Training completed from ${filename}`,
          dataDirectory: this.dataDir,
          stats
        });
        
        console.log('✅ API training completed');
        console.log(`💾 Files saved to: ${this.dataDir}`);
        
      } catch (error) {
        console.error('❌ API training failed:', error.message);
        res.status(500).json({ 
          error: error.message,
          hint: `Make sure ${filename} exists in the data/ directory`
        });
      }
    });

    // Upload corpus file endpoint (for web interface)
    this.app.post('/upload-corpus', async (req, res) => {
      const { filename = 'corpus.txt', content } = req.body;
      
      if (!content || typeof content !== 'string') {
        return res.status(400).json({ error: 'Content is required and must be a string' });
      }

      try {
        // Save corpus file to data directory
        const corpusPath = path.join(this.dataDir, filename);
        
        // Ensure data directory exists
        await this.tokenizer._ensureDataDir();
        
        // Write corpus file
        const fs = await import('fs');
        await fs.promises.writeFile(corpusPath, content, 'utf8');
        
        res.json({
          success: true,
          message: `Corpus saved to ${filename}`,
          path: corpusPath,
          dataDirectory: this.dataDir
        });
        
        console.log(`📝 Corpus uploaded: ${corpusPath}`);
        
      } catch (error) {
        console.error('❌ Upload failed:', error.message);
        res.status(500).json({ error: error.message });
      }
    });

    // List files in data directory
    this.app.get('/files', async (req, res) => {
      try {
        const fs = await import('fs');
        const files = await fs.promises.readdir(this.dataDir);
        
        const fileDetails = await Promise.all(
          files.map(async (file) => {
            const filePath = path.join(this.dataDir, file);
            const stats = await fs.promises.stat(filePath);
            return {
              name: file,
              size: stats.size,
              modified: stats.mtime,
              isFile: stats.isFile()
            };
          })
        );
        
        res.json({
          dataDirectory: this.dataDir,
          files: fileDetails.filter(f => f.isFile)
        });
        
      } catch (error) {
        res.status(500).json({ 
          error: error.message,
          dataDirectory: this.dataDir
        });
      }
    });

    // Reload tokenizer from files
    this.app.post('/reload', async (req, res) => {
      try {
        await this.loadTokenizer();
        if (this.isLoaded) {
          const stats = this.tokenizer.getStats();
          res.json({ 
            success: true, 
            message: 'Tokenizer reloaded successfully',
            dataDirectory: this.dataDir,
            stats
          });
        } else {
          res.status(503).json({ 
            error: 'Failed to reload tokenizer',
            dataDirectory: this.dataDir
          });
        }
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
    });

    // Get API documentation
    this.app.get('/docs', (req, res) => {
      res.json({
        title: 'BPE Tokenizer API',
        version: '1.0.0',
        dataDirectory: this.dataDir,
        endpoints: {
          'GET /health': 'Health check and status',
          'GET /stats': 'Get tokenizer statistics',
          'GET /files': 'List files in data directory',
          'GET /docs': 'This documentation',
          'POST /encode': 'Encode text to token IDs',
          'POST /decode': 'Decode token IDs to text',
          'POST /roundtrip': 'Test encode/decode roundtrip',
          'POST /test': 'Batch roundtrip testing',
          'POST /train': 'Train tokenizer with corpus text',
          'POST /train-file': 'Train from corpus file in data directory',
          'POST /upload-corpus': 'Upload corpus file to data directory',
          'POST /reload': 'Reload tokenizer from saved files'
        },
        examples: apiExamples
      });
    });

    // Error handling middleware
    this.app.use((error, req, res, next) => {
      console.error('API Error:', error);
      res.status(500).json({ error: 'Internal server error' });
    });

    // 404 handler
    this.app.use((req, res) => {
      res.status(404).json({ 
        error: 'Endpoint not found',
        hint: 'Visit /docs for available endpoints'
      });
    });
  }

  start(port = 3000) {
    this.app.listen(port, () => {
      console.log(`🚀 Tokenizer API server running on http://localhost:${port}`);
      console.log(`📁 Data directory: ${this.dataDir}`);
      console.log(`📊 Health check: http://localhost:${port}/health`);
      console.log(`📖 Documentation: http://localhost:${port}/docs`);
      console.log(`📂 File management: http://localhost:${port}/files`);
      console.log(`🔧 API endpoints:`);
      console.log(`   POST /encode - Encode text to IDs`);
      console.log(`   POST /decode - Decode IDs to text`);
      console.log(`   POST /roundtrip - Test roundtrip consistency`);
      console.log(`   POST /test - Batch roundtrip testing`);
      console.log(`   POST /train - Train tokenizer with corpus`);
      console.log(`   POST /train-file - Train from file in data/ directory`);
      console.log(`   POST /upload-corpus - Upload corpus file`);
      console.log(`   GET /stats - Get tokenizer statistics`);
      console.log(`   GET /files - List data directory files`);
      console.log(`   POST /reload - Reload tokenizer from files`);
    });
  }
}

// Updated API examples
const apiExamples = {
  encode: {
    method: 'POST',
    url: '/encode',
    body: {
      text: "hello world",
      addSpecial: { BOS: true, EOS: true }
    },
    response: {
      text: "hello world",
      ids: [2, 1247, 891, 3],
      length: 4
    }
  },
  
  decode: {
    method: 'POST', 
    url: '/decode',
    body: {
      ids: [2, 1247, 891, 3]
    },
    response: {
      ids: [2, 1247, 891, 3],
      text: "hello world",
      length: 4
    }
  },
  
  roundtrip: {
    method: 'POST',
    url: '/roundtrip', 
    body: {
      text: "hello world"
    },
    response: {
      success: true,
      original: "hello world",
      encoded: [1247, 891],
      decoded: "hello world",
      tokensCount: 2
    }
  },
  
  trainFromText: {
    method: 'POST',
    url: '/train',
    body: {
      corpus: "your training text here...",
      maxMerges: 1000,
      minFreq: 2,
      specialTokens: ['<PAD>', '<BOS>', '<EOS>', '<UNK>']
    },
    response: {
      success: true,
      message: "Training completed successfully",
      dataDirectory: "/path/to/data",
      stats: {
        vocabSize: 2341,
        mergesCount: 847,
        specialTokens: ['PAD', 'BOS', 'EOS', 'UNK'],
        hasModel: true
      }
    }
  },
  
  trainFromFile: {
    method: 'POST',
    url: '/train-file',
    body: {
      filename: "corpus.txt",
      maxMerges: 1000,
      minFreq: 2
    },
    response: {
      success: true,
      message: "Training completed from corpus.txt",
      dataDirectory: "/path/to/data",
      stats: {
        vocabSize: 2341,
        mergesCount: 847
      }
    }
  },
  
  uploadCorpus: {
    method: 'POST',
    url: '/upload-corpus',
    body: {
      filename: "my-corpus.txt",
      content: "This is my training corpus text..."
    },
    response: {
      success: true,
      message: "Corpus saved to my-corpus.txt",
      dataDirectory: "/path/to/data"
    }
  }
};

// Run server if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  const port = process.env.PORT || 3000;
  const api = new TokenizerAPI();
  api.start(port);
}

export { TokenizerAPI, apiExamples };