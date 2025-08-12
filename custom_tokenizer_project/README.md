# 🚀 Cool Tokenizer

A modern, production-ready BPE (Byte Pair Encoding) tokenizer implementation in JavaScript with CLI and REST API support. Built with ES6 modules, featuring comprehensive testing and cross-platform compatibility.

## ✨ Features

- ✅ **True BPE Algorithm** with proper word boundaries and end-of-word markers
- ✅ **CLI Interface** with intuitive commands and flexible parameters
- ✅ **REST API** for web applications and microservices
- ✅ **Data Directory Structure** for organized file management
- ✅ **Cross-Platform Support** (Windows, macOS, Linux)
- ✅ **Comprehensive Testing** with roundtrip verification
- ✅ **Modern ES6** with async/await and proper error handling
- ✅ **Zero Runtime Dependencies** for core functionality
- ✅ **Progress Logging** and detailed statistics
- ✅ **Configurable Training** parameters

---

## 📂 Project Structure

```
cool-tokenizer/
├── src/
│   ├── tokenizer.js      # Core BPE tokenizer implementation
│   ├── cli.js            # Command-line interface
│   └── api.js            # REST API server
├── data/
│   ├── corpus.txt        # Training corpus (user provided)
│   ├── vocab.json        # Generated vocabulary (after training)
│   └── merges.txt        # Generated BPE merges (after training)
├── cool-tokenizer.js     # CLI wrapper script
├── cool-tokenizer.cmd    # Windows batch file
├── server.js             # API server
├── package.json
└── README.md
```

---

## 🚀 Quick Setup

### Option 1: Global Installation (Recommended for Users)

```bash
# Install globally
npm install -g cool-tokenizer

# Use anywhere with simple commands
cool-tokenizer train corpus.txt 5000 2
cool-tokenizer encode "hello world"
```

### Option 2: Local Development Setup

```bash
# Clone the repository
git clone <your-repo-url>
cd cool-tokenizer

# Install dependencies
npm install

# Create data directory and sample files
npm run setup

# Use with node command
node cool-tokenizer.js train corpus.txt 5000 2
```

---

## 🏋️ Training the Tokenizer

### CLI Training

```bash
# Basic training (uses corpus.txt, defaults: 1000 merges, min freq 2)
cool-tokenizer train

# Custom parameters
cool-tokenizer train corpus.txt 5000 2 vocab.json merges.txt

# Or using npm scripts (local development)
npm run train

# Training with different corpus
cool-tokenizer train my-corpus.txt 3000 3 my-vocab.json my-merges.txt
```

### API Training

```bash
# Start the API server
npm run api
# Server runs on http://localhost:3000

# Train via API with text
curl -X POST http://localhost:3000/train \
  -H "Content-Type: application/json" \
  -d '{"corpus": "your training text here", "maxMerges": 1000, "minFreq": 2}'

# Train from corpus file in data directory
curl -X POST http://localhost:3000/train-file \
  -H "Content-Type: application/json" \
  -d '{"filename": "corpus.txt", "maxMerges": 5000, "minFreq": 2}'
```

**Example Training Output:**
```bash
$ cool-tokenizer train corpus.txt 10000 1
🚀 Training BPE tokenizer...
📖 Corpus: corpus.txt
🔢 Max merges: 10000
📊 Min frequency: 1
📁 Data directory: /path/to/project/data

📊 Initializing special tokens...
📊 Processing corpus...
📊 Found 1547 unique words
📊 Training BPE merges...
📊 Merge 0: e r (count: 156)
📊 Training complete. Learned 847 merges.
📊 Vocabulary size: 2341

✅ Training complete!
📄 Vocabulary saved to: data/vocab.json
🔗 Merges saved to: data/merges.txt
```

---

## ✍️ Encoding Text

### CLI Encoding

```bash
# Basic encoding (uses default vocab.json and merges.txt)
cool-tokenizer encode "The quick brown fox jumps over the lazy dog"

# Custom model files
cool-tokenizer encode vocab.json merges.txt "hello world"

# Using npm scripts
npm run encode "hello world"
```

### API Encoding

```bash
# Encode via API
curl -X POST http://localhost:3000/encode \
  -H "Content-Type: application/json" \
  -d '{"text": "hello world", "addSpecial": {"BOS": true, "EOS": true}}'
```

**Example Output:**
```bash
$ cool-tokenizer encode "hello world"
📝 Input text: hello world
🔢 Encoded IDs: [2,1247,891,3]
📊 Token count: 4
```

---

## 🔄 Decoding Tokens

### CLI Decoding

```bash
# Basic decoding
cool-tokenizer decode "[1247, 891, 2156]"

# Custom model files
cool-tokenizer decode vocab.json merges.txt "[45, 123, 67]"
```

### API Decoding

```bash
# Decode via API
curl -X POST http://localhost:3000/decode \
  -H "Content-Type: application/json" \
  -d '{"ids": [2, 1247, 891, 3]}'
```

**Example Output:**
```bash
$ cool-tokenizer decode "[1247, 891, 2156]"
🔢 Input IDs: [1247,891,2156]
📝 Decoded text: hello world
```

---

## 🧪 Testing & Validation

### CLI Testing

```bash
# Test single text roundtrip
cool-tokenizer test vocab.json merges.txt "hello world"

# Test multiple predefined samples
cool-tokenizer test

# Test with custom texts
cool-tokenizer test vocab.json merges.txt "text 1" "text 2" "text 3"
```

### API Testing

```bash
# Single roundtrip test
curl -X POST http://localhost:3000/roundtrip \
  -H "Content-Type: application/json" \
  -d '{"text": "hello world"}'

# Batch testing
curl -X POST http://localhost:3000/test \
  -H "Content-Type: application/json" \
  -d '{"texts": ["hello world", "test text"], "verbose": false}'
```

**Example Test Output:**
```bash
$ cool-tokenizer test
🧪 Running roundtrip tests on 4 samples...

✅ Test 1: PASSED
✅ Test 2: PASSED  
✅ Test 3: PASSED
✅ Test 4: PASSED

📊 Summary: 4 passed, 0 failed (100.0% success rate)
```

---

## 📊 Statistics & Information

### CLI Commands

```bash
# Get tokenizer statistics
cool-tokenizer stats

# Get help
cool-tokenizer
```

### API Endpoints

```bash
# Health check
curl http://localhost:3000/health

# Get statistics
curl http://localhost:3000/stats

# List files in data directory
curl http://localhost:3000/files

# API documentation
curl http://localhost:3000/docs
```

---

## 🌐 REST API Reference

### Server Management

```bash
# Start API server
npm run api

# Development server with auto-restart
npm run dev
```

### Core Endpoints

| Method | Endpoint | Description | Body Parameters |
|--------|----------|-------------|----------------|
| `GET` | `/health` | Health check and status | - |
| `GET` | `/stats` | Tokenizer statistics | - |
| `GET` | `/files` | List data directory files | - |
| `GET` | `/docs` | API documentation | - |
| `POST` | `/encode` | Encode text to IDs | `{text, addSpecial?}` |
| `POST` | `/decode` | Decode IDs to text | `{ids}` |
| `POST` | `/roundtrip` | Test encode/decode | `{text}` |
| `POST` | `/test` | Batch roundtrip testing | `{texts, verbose?}` |
| `POST` | `/train` | Train with text | `{corpus, maxMerges?, minFreq?, specialTokens?}` |
| `POST` | `/train-file` | Train from file | `{filename?, maxMerges?, minFreq?, specialTokens?}` |
| `POST` | `/upload-corpus` | Upload corpus file | `{filename?, content}` |
| `POST` | `/reload` | Reload tokenizer | - |

### API Usage Examples

**Training Workflow:**
```bash
# 1. Upload corpus
curl -X POST http://localhost:3000/upload-corpus \
  -H "Content-Type: application/json" \
  -d '{"filename": "my-corpus.txt", "content": "training text here..."}'

# 2. Train from uploaded file
curl -X POST http://localhost:3000/train-file \
  -H "Content-Type: application/json" \
  -d '{"filename": "my-corpus.txt", "maxMerges": 1000}'

# 3. Use the tokenizer
curl -X POST http://localhost:3000/encode \
  -H "Content-Type: application/json" \
  -d '{"text": "hello world"}'
```

---

## 📦 CLI Commands Reference

| Command | Description | Example |
|---------|-------------|---------|
| `train [corpus] [maxMerges] [minFreq]` | Train tokenizer | `cool-tokenizer train corpus.txt 5000 2` |
| `encode [vocab] [merges] "text"` | Encode text to IDs | `cool-tokenizer encode "hello world"` |
| `decode [vocab] [merges] "[ids]"` | Decode IDs to text | `cool-tokenizer decode "[1,2,3]"` |
| `test [vocab] [merges] [texts...]` | Roundtrip testing | `cool-tokenizer test "text1" "text2"` |
| `stats [vocab] [merges]` | Show statistics | `cool-tokenizer stats` |

**All parameters in `[]` are optional and use sensible defaults.*

---

## 🛠 Programmatic Usage

```javascript
import { BPETokenizer } from './src/tokenizer.js';

// Initialize with data directory
const tokenizer = new BPETokenizer('./data');

// Train from file
await tokenizer.trainFromFile('corpus.txt', 5000, 2);
await tokenizer.save('vocab.json', 'merges.txt');

// Or train from text
await tokenizer.train(corpusText, 5000, 2);

// Load existing model
const tokenizer2 = new BPETokenizer('./data');
await tokenizer2.load('vocab.json', 'merges.txt');

// Use the tokenizer
const ids = tokenizer2.encode("hello world", {BOS: true, EOS: true});
const text = tokenizer2.decode(ids);

// Test consistency
const result = tokenizer2.roundtrip("test text", true);
console.log(result.success); // true/false

// Get statistics
const stats = tokenizer2.getStats();
console.log(stats);
```

---

## 🎯 Advanced Configuration

### Training Parameters

- **`maxMerges`**: Maximum number of merge operations (default: 1000)
- **`minFreq`**: Minimum frequency for a pair to be merged (default: 2)
- **`specialTokens`**: Array of special tokens (default: `['<PAD>', '<BOS>', '<EOS>', '<UNK>', '<MASK>']`)

### Environment Variables

```bash
# Set custom port for API server
PORT=3001 npm run api

# Enable debug mode
DEBUG=1 cool-tokenizer train corpus.txt
```

### Data Directory Management

```bash
# Create data directory structure
npm run setup

# List all files in data directory (via API)
curl http://localhost:3000/files
```

---

## 🔧 Development & Testing

```bash
# Install dependencies
npm install

# Run comprehensive test
npm run test-roundtrip

# Start API in development mode
npm run dev

# Make scripts executable (Unix-like systems)
npm run make-executable
```

---

## 📊 Understanding the Output

### Generated Files

- **`data/vocab.json`**: Maps tokens to unique ID numbers
- **`data/merges.txt`**: Merge rules in application order
- **`data/corpus.txt`**: Your training data (user provided)

### Training Quality Indicators

- **High merge count**: More vocabulary compression
- **100% roundtrip success**: Perfect tokenization quality
- **Low token count**: Better compression efficiency

### Performance Metrics

```bash
$ cool-tokenizer stats
📊 Tokenizer Statistics:
  📚 Vocabulary size: 2341
  🔗 Number of merges: 847
  🏷️  Special tokens: PAD, BOS, EOS, UNK, MASK
  📁 Data directory: /path/to/data
  ✅ Has trained model: Yes
```

---

## 🌍 Cross-Platform Support

- ✅ **Windows**: Uses `.cmd` batch files automatically
- ✅ **macOS/Linux**: Uses executable permissions
- ✅ **npm scripts**: Work consistently across all platforms
- ✅ **Global installation**: Handles platform differences automatically

---

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch
3. Make your changes with tests
4. Ensure cross-platform compatibility
5. Submit a pull request

---

## 📄 License

MIT License - see LICENSE file for details.

---

## 🆘 Troubleshooting

### Common Issues

**"Tokenizer not loaded" error:**
```bash
# Make sure you've trained a model first
cool-tokenizer train corpus.txt

# Or check if files exist
ls data/
```

**Permission denied (Unix-like systems):**
```bash
# Make scripts executable
npm run make-executable
```

**Module import errors:**
```bash
# Ensure Node.js v16+ is installed
node --version

# Reinstall dependencies
npm install
```

**API server not starting:**
```bash
# Check if port is available
PORT=3001 npm run api

# View detailed errors
DEBUG=1 npm run api
```

---

*Built with ❤️ by Arpan Chatterjee as a part of the Chai Aur Code GenAI with JS cohort*