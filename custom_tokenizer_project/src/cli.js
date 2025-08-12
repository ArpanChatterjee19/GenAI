#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Recreate __filename and __dirname for ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import { BPETokenizer } from './tokenizer.js'; // include .js for ESM

const [,, cmd, ...args] = process.argv;

// Helper function to check if file exists
function fileExists(filePath) {
  try {
    return fs.existsSync(filePath);
  } catch (error) {
    return false;
  }
}

(async () => {
  try {
    // Initialize tokenizer with data directory
    const dataDir = path.join(__dirname, '..', 'data');
    const tk = new BPETokenizer(dataDir);
    
    if (cmd === 'train') {
      // Usage: npm run train [corpus_filename] [vocab_filename] [merges_filename]
      const corpusFilename = args[0] || 'corpus.txt';
      const vocabFilename = args[1] || 'vocab.json';
      const mergesFilename = args[2] || 'merges.txt';
      
      const corpusPath = path.join(dataDir, corpusFilename);
      
      if (!fileExists(corpusPath)) {
        console.error('❌ Corpus not found:', corpusPath);
        console.log('💡 Make sure your corpus file is in the data/ directory');
        process.exit(1);
      }
      
      console.log('🚀 Training BPE tokenizer...');
      console.log('📖 Corpus:', corpusPath);
      console.log('📁 Data directory:', dataDir);
      
      // Train from file with progress callback
      await tk.trainFromFile(corpusFilename, 1000, 2, undefined, (msg) => {
        console.log('📊', msg);
      });
      
      // Save vocabulary and merges
      await tk.save(vocabFilename, mergesFilename);
      
      console.log('✅ Training complete!');
      console.log('📄 Vocabulary saved to:', path.join(dataDir, vocabFilename));
      console.log('🔗 Merges saved to:', path.join(dataDir, mergesFilename));
      console.log('📊 Stats:', tk.getStats());
      
    } else if (cmd === 'encode') {
      let vocabFilename, mergesFilename, text;
      
      // Smart detection: if first arg ends with .json and second with .txt, use custom files
      if (args.length >= 3 && args[0].endsWith('.json') && args[1].endsWith('.txt')) {
        // Custom files mode: npm run encode vocab.json merges.txt "text"
        vocabFilename = args[0];
        mergesFilename = args[1];
        text = args.slice(2).join(' ');
        console.log('📁 Using custom files:', vocabFilename, mergesFilename);
      } else {
        // Default mode: npm run encode "text"
        vocabFilename = 'vocab.json';
        mergesFilename = 'merges.txt';
        text = args.join(' ');
        console.log('📁 Using default files:', vocabFilename, mergesFilename);
      }
      
      if (!text) {
        console.error('❌ No text provided to encode');
        console.log('Usage (default): npm run encode "your text here"');
        console.log('Usage (custom):  npm run encode vocab.json merges.txt "your text here"');
        process.exit(1);
      }
      
      const vocabPath = path.join(dataDir, vocabFilename);
      const mergesPath = path.join(dataDir, mergesFilename);
      
      if (!fileExists(vocabPath)) {
        console.error('❌ Vocabulary file not found:', vocabPath);
        console.log('💡 Train a model first with: npm run train');
        process.exit(1);
      }
      
      if (!fileExists(mergesPath)) {
        console.error('❌ Merges file not found:', mergesPath);
        console.log('💡 Train a model first with: npm run train');
        process.exit(1);
      }
      
      console.log('🔤 Loading tokenizer...');
      await tk.load(vocabFilename, mergesFilename);
      
      const ids = tk.encode(text, { BOS: true, EOS: true });
      console.log('📝 Input text:', text);
      console.log('🔢 Encoded IDs:', JSON.stringify(ids));
      console.log('📊 Token count:', ids.length);
      
    } else if (cmd === 'decode') {
      let vocabFilename, mergesFilename, idsArg;
      
      // Smart detection: if first arg ends with .json and second with .txt, use custom files
      if (args.length >= 3 && args[0].endsWith('.json') && args[1].endsWith('.txt')) {
        // Custom files mode: npm run decode vocab.json merges.txt "[1,2,3]"
        vocabFilename = args[0];
        mergesFilename = args[1];
        idsArg = args[2];
        console.log('📁 Using custom files:', vocabFilename, mergesFilename);
      } else {
        // Default mode: npm run decode "[1,2,3]"
        vocabFilename = 'vocab.json';
        mergesFilename = 'merges.txt';
        idsArg = args[0];
        console.log('📁 Using default files:', vocabFilename, mergesFilename);
      }
      
      if (!idsArg) {
        console.error('❌ No token IDs provided to decode');
        console.log('Usage (default): npm run decode "[1,2,3,4]"');
        console.log('Usage (custom):  npm run decode vocab.json merges.txt "[1,2,3,4]"');
        process.exit(1);
      }
      
      const vocabPath = path.join(dataDir, vocabFilename);
      const mergesPath = path.join(dataDir, mergesFilename);
      
      if (!fileExists(vocabPath)) {
        console.error('❌ Vocabulary file not found:', vocabPath);
        console.log('💡 Train a model first with: npm run train');
        process.exit(1);
      }
      
      if (!fileExists(mergesPath)) {
        console.error('❌ Merges file not found:', mergesPath);
        console.log('💡 Train a model first with: npm run train');
        process.exit(1);
      }
      
      let ids;
      try {
        ids = JSON.parse(idsArg);
        if (!Array.isArray(ids)) {
          throw new Error('Expected array of numbers');
        }
      } catch (error) {
        console.error('❌ Invalid JSON format for token IDs:', idsArg);
        console.log('💡 Use format: "[1,2,3,4]"');
        process.exit(1);
      }
      
      console.log('🔤 Loading tokenizer...');
      await tk.load(vocabFilename, mergesFilename);
      
      const decodedText = tk.decode(ids);
      console.log('🔢 Input IDs:', JSON.stringify(ids));
      console.log('📝 Decoded text:', decodedText);
      
    } else if (cmd === 'test') {
      let vocabFilename, mergesFilename, testTexts;
      
      // Smart detection: if first arg ends with .json and second with .txt, use custom files
      if (args.length >= 2 && args[0].endsWith('.json') && args[1].endsWith('.txt')) {
        // Custom files mode: npm run test vocab.json merges.txt "text1" "text2"
        vocabFilename = args[0];
        mergesFilename = args[1];
        testTexts = args.slice(2);
        console.log('📁 Using custom files:', vocabFilename, mergesFilename);
      } else {
        // Default mode: npm run test "text1" "text2" or just npm run test
        vocabFilename = 'vocab.json';
        mergesFilename = 'merges.txt';
        testTexts = args;
        console.log('📁 Using default files:', vocabFilename, mergesFilename);
      }
      
      const vocabPath = path.join(dataDir, vocabFilename);
      const mergesPath = path.join(dataDir, mergesFilename);
      
      if (!fileExists(vocabPath) || !fileExists(mergesPath)) {
        console.error('❌ Model files not found');
        console.log('💡 Train a model first with: npm run train');
        process.exit(1);
      }
      
      console.log('🔤 Loading tokenizer...');
      await tk.load(vocabFilename, mergesFilename);
      
      const defaultTests = [
        "hello world",
        "the quick brown fox jumps over the lazy dog",
        "machine learning is fascinating",
        "tokenization with byte pair encoding"
      ];
      
      const textsToTest = testTexts.length > 0 ? testTexts : defaultTests;
      tk.testRoundtrip(textsToTest, false);
      
    } else if (cmd === 'stats') {
      let vocabFilename, mergesFilename;
      
      // Smart detection: if first arg ends with .json and second with .txt, use custom files
      if (args.length >= 2 && args[0].endsWith('.json') && args[1].endsWith('.txt')) {
        // Custom files mode: npm run stats vocab.json merges.txt
        vocabFilename = args[0];
        mergesFilename = args[1];
        console.log('📁 Using custom files:', vocabFilename, mergesFilename);
      } else {
        // Default mode: npm run stats
        vocabFilename = 'vocab.json';
        mergesFilename = 'merges.txt';
        console.log('📁 Using default files:', vocabFilename, mergesFilename);
      }
      
      const vocabPath = path.join(dataDir, vocabFilename);
      const mergesPath = path.join(dataDir, mergesFilename);
      
      if (!fileExists(vocabPath) || !fileExists(mergesPath)) {
        console.error('❌ Model files not found');
        console.log('💡 Train a model first with: npm run train');
        process.exit(1);
      }
      
      console.log('🔤 Loading tokenizer...');
      await tk.load(vocabFilename, mergesFilename);
      
      const stats = tk.getStats();
      console.log('📊 Tokenizer Statistics:');
      console.log('  📚 Vocabulary size:', stats.vocabSize);
      console.log('  🔗 Number of merges:', stats.mergesCount);
      console.log('  🏷️  Special tokens:', stats.specialTokens.join(', '));
      console.log('  📁 Data directory:', stats.dataDirectory);
      console.log('  ✅ Has trained model:', stats.hasModel ? 'Yes' : 'No');
      
    } else {
      console.log('🤖 BPE Tokenizer CLI');
      console.log('');
      console.log('Available commands:');
      console.log('');
      console.log('📚 Training:');
      console.log('  npm run train [corpus.txt] [vocab.json] [merges.txt]');
      console.log('    Train a new BPE tokenizer from corpus file in data/ directory');
      console.log('');
      console.log('🔤 Encoding/Decoding:');
      console.log('  npm run encode "text to encode"                    # Use defaults');
      console.log('  npm run encode vocab.json merges.txt "text"       # Use custom files');
      console.log('  npm run decode "[1,2,3,4]"                        # Use defaults');
      console.log('  npm run decode vocab.json merges.txt "[1,2,3,4]"  # Use custom files');
      console.log('');
      console.log('🧪 Testing:');
      console.log('  npm run test                                      # Use defaults, test samples');
      console.log('  npm run test "text1" "text2"                      # Use defaults, custom texts');
      console.log('  npm run test vocab.json merges.txt "text1"        # Use custom files');
      console.log('');
      console.log('📊 Information:');
      console.log('  npm run stats                                     # Use defaults');
      console.log('  npm run stats vocab.json merges.txt               # Use custom files');
      console.log('');
      console.log('💡 All data files are stored in the data/ directory');
      console.log('💡 Default files: corpus.txt, vocab.json, merges.txt');
      console.log('💡 The CLI automatically detects if you\'re using custom files or defaults');
    }
  } catch (error) {
    console.error('❌ Error:', error.message);
    if (process.env.DEBUG) {
      console.error(error.stack);
    }
    process.exit(1);
  }
})();