import fs from "fs";
import path from "path";

export class BPETokenizer {
  constructor(dataDir = "data") {
    this.vocab = {}; // token -> id
    this.id2token = {}; // id -> token
    this.merges = []; // array of merge pairs, in order
    this.specialTokens = {}; // name -> token string e.g. PAD -> "<PAD>"
    this.unkToken = "<UNK>";
    this.dataDir = dataDir; // Directory for data files
  }

  /**
   * Initialize special tokens
   * @param {string[]} list - List of special tokens
   */
  initSpecialTokens(list = ["<PAD>", "<BOS>", "<EOS>", "<UNK>", "<MASK>"]) {
    this.specialTokens = {};
    list.forEach((tok) => {
      this.specialTokens[tok.replace(/[<>]/g, "").toUpperCase()] = tok;
    });
    if (!list.includes(this.unkToken)) {
      list.push(this.unkToken);
    }
  }

  /**
   * Ensure data directory exists
   * @private
   */
  async _ensureDataDir() {
    try {
      await fs.promises.mkdir(this.dataDir, { recursive: true });
    } catch (error) {
      throw new Error(`Failed to create data directory: ${error.message}`);
    }
  }

  /**
   * Get full path for data file
   * @param {string} filename - File name
   * @returns {string} - Full path
   * @private
   */
  _getDataPath(filename) {
    return path.join(this.dataDir, filename);
  }

  /**
   * Represent a word as characters plus an end-of-word marker
   * @param {string} word
   * @returns {string[]}
   */
  _getInitialTokens(word) {
    if (!word || typeof word !== "string") return [];
    return word.split("").concat(["</w>"]);
  }

  /**
   * Get frequencies of adjacent symbol pairs across token lists
   * @param {string[][]} wordTokensList
   * @returns {Object}
   */
  _getPairFrequencies(wordTokensList) {
    const freqs = Object.create(null);
    for (const tokens of wordTokensList) {
      for (let i = 0; i < tokens.length - 1; i++) {
        const pair = tokens[i] + " " + tokens[i + 1];
        freqs[pair] = (freqs[pair] || 0) + 1;
      }
    }
    return freqs;
  }

  /**
   * Merge a specific pair in all words
   * @param {string} pair
   * @param {string[][]} wordTokensList
   * @returns {string[][]}
   */
  _mergePair(pair, wordTokensList) {
    const [a, b] = pair.split(" ");
    const merged = a + b;
    return wordTokensList.map((tokens) => {
      const out = [];
      for (let i = 0; i < tokens.length; i++) {
        if (i < tokens.length - 1 && tokens[i] === a && tokens[i + 1] === b) {
          out.push(merged);
          i++; // skip next
        } else {
          out.push(tokens[i]);
        }
      }
      return out;
    });
  }

  /**
   * Train BPE merges from corpus text
   * @param {string} corpusText - Training text
   * @param {number} maxMerges - Maximum number of merges to perform
   * @param {number} minFreq - Minimum frequency for a pair to be merged
   * @param {string[]} specialTokens - List of special tokens
   * @param {Function} progressCallback - Optional progress callback
   */
//   async train(
//     corpusText,
//     maxMerges = 10000,
//     minFreq = 1,
//     specialTokens = ["<PAD>", "<BOS>", "<EOS>", "<UNK>", "<MASK>"],
//     progressCallback = null
//   ) {
//     if (!corpusText || typeof corpusText !== "string") {
//       throw new Error("Invalid corpus text provided");
//     }

//     const log = progressCallback || (() => {});

//     log("Initializing special tokens...");
//     this.initSpecialTokens(specialTokens);

//     log("Processing corpus...");
//     // Build word frequency map (simple whitespace tokenization)
//     const words = corpusText
//       .toLowerCase()
//       .replace(/\s+/g, " ")
//       .trim()
//       .split(" ")
//       .filter((w) => w.length > 0);

//     const wordFreq = Object.create(null);
//     for (const w of words) {
//       wordFreq[w] = (wordFreq[w] || 0) + 1;
//     }

//     log(`Found ${Object.keys(wordFreq).length} unique words`);

//     // Initial token list per word, replicated by frequency
//     let wordTokensList = [];
//     const uniqueWords = Object.keys(wordFreq);
//     for (const w of uniqueWords) {
//       const tokens = this._getInitialTokens(w);
//       for (let i = 0; i < wordFreq[w]; i++) {
//         wordTokensList.push([...tokens]);
//       }
//     }

//     // Add every unique character in corpus to vocab first
//     const allChars = new Set();
//     for (const w of uniqueWords) {
//       for (const ch of w) {
//         allChars.add(ch);
//       }
//     }

//     // Add end-of-word marker too
//     allChars.add("</w>");

//     // Add to vocab mapping before merges
//     this.vocab = Object.create(null);
//     this.id2token = Object.create(null);
//     let token_id = 0;

//     // Add special tokens first
//     for (const tok of Object.values(this.specialTokens)) {
//       this.vocab[tok] = token_id;
//       this.id2token[token_id] = tok;
//       token_id++;
//     }

//     // Build vocabulary from final tokens
//     const tokenSet = new Set();
//     for (const tokens of wordTokensList) {
//       tokens.forEach((t) => tokenSet.add(t));
//     }

//     // Add special tokens
//     Object.values(this.specialTokens).forEach((t) => tokenSet.add(t));
//     tokenSet.add(this.unkToken);

//     // Add all characters from corpus to ensure no <UNK>
//     for (const ch of allChars) {
//       tokenSet.add(ch);
//     }

//     // Add regular tokens (chars + merges)
//     for (const tok of tokenSet) {
//       if (!Object.prototype.hasOwnProperty.call(this.vocab, tok)) {
//         this.vocab[tok] = token_id;
//         this.id2token[token_id] = tok;
//         token_id++;
//       }
//     }

//     log("Training BPE merges...");
//     const merges = [];
//     for (let iter = 0; iter < maxMerges; iter++) {
//       const freqs = this._getPairFrequencies(wordTokensList);
//       let bestPair = null;
//       let bestCount = 0;

//       for (const [pair, count] of Object.entries(freqs)) {
//         if (count > bestCount) {
//           bestCount = count;
//           bestPair = pair;
//         }
//       }

//       if (!bestPair || bestCount < minFreq) {
//         log(
//           `Stopping at iteration ${iter}: best count ${bestCount} < minFreq ${minFreq}`
//         );
//         break;
//       }

//       wordTokensList = this._mergePair(bestPair, wordTokensList);
//       merges.push(bestPair);

//       if (iter % 100 === 0) {
//         log(`Merge ${iter}: ${bestPair} (count: ${bestCount})`);
//       }
//     }

//     this.merges = merges;
//     log(`Training complete. Learned ${merges.length} merges.`);

//     // Create vocab mapping
//     this.vocab = Object.create(null);
//     this.id2token = Object.create(null);
//     let id = 0;

//     // Add special tokens first
//     for (const tok of Object.values(this.specialTokens)) {
//       this.vocab[tok] = id;
//       this.id2token[id] = tok;
//       id++;
//     }

//     // Add regular tokens
//     for (const tok of Array.from(tokenSet)) {
//       if (!Object.prototype.hasOwnProperty.call(this.vocab, tok)) {
//         this.vocab[tok] = id;
//         this.id2token[id] = tok;
//         id++;
//       }
//     }

//     log(`Vocabulary size: ${Object.keys(this.vocab).length}`);
//   }

  async train(
    corpusText,
    maxMerges = 10000,
    minFreq = 1,
    specialTokens = ["<PAD>", "<BOS>", "<EOS>", "<UNK>", "<MASK>"],
    progressCallback = null
  ) {
    if (!corpusText || typeof corpusText !== "string") {
      throw new Error("Invalid corpus text provided");
    }

    const log = progressCallback || (() => {});

    log("Initializing special tokens...");
    this.initSpecialTokens(specialTokens);

    log("Processing corpus...");
    // Build word frequency map (simple whitespace tokenization)
    const words = corpusText
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim()
      .split(" ")
      .filter((w) => w.length > 0);

    const wordFreq = Object.create(null);
    for (const w of words) {
      wordFreq[w] = (wordFreq[w] || 0) + 1;
    }

    log(`Found ${Object.keys(wordFreq).length} unique words`);

    // Initial token list per word, replicated by frequency
    let wordTokensList = [];
    const uniqueWords = Object.keys(wordFreq);
    for (const w of uniqueWords) {
      const tokens = this._getInitialTokens(w);
      for (let i = 0; i < wordFreq[w]; i++) {
        wordTokensList.push([...tokens]);
      }
    }

    // Add every unique character in corpus to vocab first
    const allChars = new Set();
    for (const w of uniqueWords) {
      for (const ch of w) {
        allChars.add(ch);
      }
    }

    // Add end-of-word marker too
    allChars.add("</w>");

    // Add to vocab mapping before merges
    this.vocab = Object.create(null);
    this.id2token = Object.create(null);
    let token_id = 0;

    // Add special tokens first
    for (const tok of Object.values(this.specialTokens)) {
      this.vocab[tok] = token_id;
      this.id2token[token_id] = tok;
      token_id++;
    }

    // Add all characters
    for (const ch of allChars) {
      if (!Object.prototype.hasOwnProperty.call(this.vocab, ch)) {
        this.vocab[ch] = token_id;
        this.id2token[token_id] = ch;
        token_id++;
      }
    }

    log("Training BPE merges...");
    const merges = [];
    for (let iter = 0; iter < maxMerges; iter++) {
      const freqs = this._getPairFrequencies(wordTokensList);
      let bestPair = null;
      let bestCount = 0;

      for (const [pair, count] of Object.entries(freqs)) {
        if (count > bestCount) {
          bestCount = count;
          bestPair = pair;
        }
      }

      if (!bestPair || bestCount < minFreq) {
        log(
          `Stopping at iteration ${iter}: best count ${bestCount} < minFreq ${minFreq}`
        );
        break;
      }

      wordTokensList = this._mergePair(bestPair, wordTokensList);
      merges.push(bestPair);

      if (iter % 100 === 0) {
        log(`Merge ${iter}: ${bestPair} (count: ${bestCount})`);
      }
    }

    this.merges = merges;
    log(`Training complete. Learned ${merges.length} merges.`);

    // Build vocabulary from final tokens
    const tokenSet = new Set();
    for (const tokens of wordTokensList) {
      tokens.forEach((t) => tokenSet.add(t));
    }

    // Add special tokens
    Object.values(this.specialTokens).forEach((t) => tokenSet.add(t));
    tokenSet.add(this.unkToken);

    // Create vocab mapping
    this.vocab = Object.create(null);
    this.id2token = Object.create(null);
    let id = 0;

    // Add special tokens first
    for (const tok of Object.values(this.specialTokens)) {
      this.vocab[tok] = id;
      this.id2token[id] = tok;
      id++;
    }

    // Add regular tokens
    for (const tok of Array.from(tokenSet)) {
      if (!Object.prototype.hasOwnProperty.call(this.vocab, tok)) {
        this.vocab[tok] = id;
        this.id2token[id] = tok;
        id++;
      }
    }

    log(`Vocabulary size: ${Object.keys(this.vocab).length}`);
  }



  /**
   * Apply merges in the learned order to a symbol list
   * @param {string[]} symbols
   * @returns {string[]}
   */
  _applyMergesToSymbols(symbols) {
    for (const pair of this.merges) {
      const [a, b] = pair.split(" ");
      const merged = a + b;
      const out = [];
      for (let i = 0; i < symbols.length; i++) {
        if (
          i < symbols.length - 1 &&
          symbols[i] === a &&
          symbols[i + 1] === b
        ) {
          out.push(merged);
          i++;
        } else {
          out.push(symbols[i]);
        }
      }
      symbols = out;
    }
    return symbols;
  }

  /**
   * Encode a text to token ids
   * @param {string} text - Input text
   * @param {Object} addSpecial - Special tokens to add
   * @returns {number[]}
   */
  encode(text, addSpecial = { BOS: false, EOS: false }) {
    if (!text || typeof text !== "string") {
      return [];
    }

    const tokens = [];
    if (addSpecial.BOS && this.specialTokens.BOS) {
      tokens.push(this.specialTokens.BOS);
    }

    const words = text.toLowerCase().split(/\s+/).filter(Boolean);
    for (const w of words) {
      let symbols = this._getInitialTokens(w);
      symbols = this._applyMergesToSymbols(symbols);
      for (const s of symbols) {
        let tok;
        if (Object.prototype.hasOwnProperty.call(this.vocab, s)) {
          tok = s;
        } else if (s.length === 1) {
          // If it's a single char not in vocab, add it dynamically
          const newId = Object.keys(this.vocab).length;
          this.vocab[s] = newId;
          this.id2token[newId] = s;
          tok = s;
        } else {
          tok = this.unkToken;
        }
        // If token is not in vocab, use UNK
        tokens.push(tok);
      }
    }

    if (addSpecial.EOS && this.specialTokens.EOS) {
      tokens.push(this.specialTokens.EOS);
    }

    return tokens.map((t) => this.vocab[t] ?? this.vocab[this.unkToken]);
  }

  /**
   * Decode ids back to text
   * @param {number[]} ids - Token IDs
   * @returns {string}
   */
  decode(ids) {
    if (!Array.isArray(ids)) {
      return "";
    }

    const toks = ids.map((id) => this.id2token[id] ?? this.unkToken);
    const words = [];
    let curr = "";

    for (const t of toks) {
      // Skip special tokens except UNK
      if (
        Object.values(this.specialTokens).includes(t) &&
        t !== this.unkToken
      ) {
        continue;
      }

      // Handle unknowns: if token is <UNK>, try to recover from id2token
      if (t === this.unkToken) {
        const original = this.id2token[ids[toks.indexOf(t)]]; // Get raw from ID if stored
        if (original && original !== this.unkToken) {
          curr += original;
        } else {
          continue;
        }
      }

      if (t === "</w>") {
        if (curr) {
          words.push(curr);
          curr = "";
        }
        continue;
      }

      if (t.endsWith("</w>")) {
        const core = t.replace(/<\/w>$/, "");
        curr += core;
        words.push(curr);
        curr = "";
      } else {
        curr += t;
      }
    }

    if (curr) {
      words.push(curr);
    }

    return words.join(" ");
  }

  /**
   * Save vocabulary to vocab.json in data directory
   * @param {string} filename - Filename (defaults to vocab.json)
   */
  async saveVocab(filename = "vocab.json") {
    try {
      await this._ensureDataDir();
      const vocabPath = this._getDataPath(filename);
      await fs.promises.writeFile(
        vocabPath,
        JSON.stringify(this.vocab, null, 2),
        "utf8"
      );
    } catch (error) {
      throw new Error(`Failed to save vocabulary: ${error.message}`);
    }
  }

  /**
   * Save merges to merges.txt in data directory
   * @param {string} filename - Filename (defaults to merges.txt)
   */
  async saveMerges(filename = "merges.txt") {
    try {
      await this._ensureDataDir();
      const mergesPath = this._getDataPath(filename);
      const mergesStr = this.merges.join("\n");
      await fs.promises.writeFile(mergesPath, mergesStr, "utf8");
    } catch (error) {
      throw new Error(`Failed to save merges: ${error.message}`);
    }
  }

  /**
   * Save both vocab and merges to data directory
   * @param {string} vocabFilename - Vocabulary filename (defaults to vocab.json)
   * @param {string} mergesFilename - Merges filename (defaults to merges.txt)
   */
  async save(vocabFilename = "vocab.json", mergesFilename = "merges.txt") {
    await Promise.all([
      this.saveVocab(vocabFilename),
      this.saveMerges(mergesFilename),
    ]);
  }

  /**
   * Load vocabulary from data directory
   * @param {string} filename - Filename (defaults to vocab.json)
   */
  async loadVocab(filename = "vocab.json") {
    try {
      const vocabPath = this._getDataPath(filename);
      const raw = await fs.promises.readFile(vocabPath, "utf8");
      this.vocab = JSON.parse(raw);

      // Rebuild id2token mapping
      this.id2token = Object.create(null);
      for (const [token, id] of Object.entries(this.vocab)) {
        this.id2token[id] = token;
      }
    } catch (error) {
      throw new Error(`Failed to load vocabulary: ${error.message}`);
    }
  }

  /**
   * Load merges from data directory
   * @param {string} filename - Filename (defaults to merges.txt)
   */
  async loadMerges(filename = "merges.txt") {
    try {
      const mergesPath = this._getDataPath(filename);
      const raw = await fs.promises.readFile(mergesPath, "utf8");
      this.merges = raw.split("\n").filter(Boolean);
    } catch (error) {
      throw new Error(`Failed to load merges: ${error.message}`);
    }
  }

  /**
   * Load both vocab and merges from data directory
   * @param {string} vocabFilename - Vocabulary filename (defaults to vocab.json)
   * @param {string} mergesFilename - Merges filename (defaults to merges.txt)
   */
  async load(vocabFilename = "vocab.json", mergesFilename = "merges.txt") {
    await Promise.all([
      this.loadVocab(vocabFilename),
      this.loadMerges(mergesFilename),
    ]);

    // Rebuild special tokens mapping from loaded vocab
    this.specialTokens = {};
    const specialTokensList = ["<PAD>", "<BOS>", "<EOS>", "<UNK>", "<MASK>"];
    for (const token of specialTokensList) {
      if (Object.prototype.hasOwnProperty.call(this.vocab, token)) {
        this.specialTokens[token.replace(/[<>]/g, "").toUpperCase()] = token;
      }
    }
  }

  /**
   * Load corpus from data directory
   * @param {string} filename - Corpus filename (defaults to corpus.txt)
   * @returns {string} - Corpus text
   */
  async loadCorpus(filename = "corpus.txt") {
    try {
      const corpusPath = this._getDataPath(filename);
      return await fs.promises.readFile(corpusPath, "utf8");
    } catch (error) {
      throw new Error(`Failed to load corpus: ${error.message}`);
    }
  }

  /**
   * Train from corpus file in data directory
   * @param {string} corpusFilename - Corpus filename (defaults to corpus.txt)
   * @param {number} maxMerges - Maximum number of merges to perform
   * @param {number} minFreq - Minimum frequency for a pair to be merged
   * @param {string[]} specialTokens - List of special tokens
   * @param {Function} progressCallback - Optional progress callback
   */
  async trainFromFile(
    corpusFilename = "corpus.txt",
    maxMerges = 10000,
    minFreq = 1,
    specialTokens = ["<PAD>", "<BOS>", "<EOS>", "<UNK>", "<MASK>"],
    progressCallback = null
  ) {
    const log = progressCallback || (() => {});
    log(`Loading corpus from ${corpusFilename}...`);

    const corpusText = await this.loadCorpus(corpusFilename);
    await this.train(
      corpusText,
      maxMerges,
      minFreq,
      specialTokens,
      progressCallback
    );
  }

  /**
   * Test roundtrip: encode text then decode back and compare
   * @param {string} text - Text to test
   * @param {boolean} verbose - Whether to show detailed output
   * @returns {Object} - Test results with success status and details
   */
  roundtrip(text, verbose = false) {
    if (!text || typeof text !== "string") {
      return { success: false, error: "Invalid input text" };
    }

    try {
      // Encode
      const encoded = this.encode(text);

      // Decode
      const decoded = this.decode(encoded);

      // Compare
      const originalNormalized = text.toLowerCase().trim().replace(/\s+/g, " ");
      const decodedNormalized = decoded
        .toLowerCase()
        .trim()
        .replace(/\s+/g, " ");
      const success = originalNormalized === decodedNormalized;

      const result = {
        success,
        original: text,
        encoded: encoded,
        decoded: decoded,
        originalNormalized,
        decodedNormalized,
        tokensCount: encoded.length,
      };

      if (verbose) {
        console.log("=== ROUNDTRIP TEST ===");
        console.log("Original:", text);
        console.log("Encoded: ", encoded);
        console.log("Decoded: ", decoded);
        console.log("Success: ", success ? "✅" : "❌");
        if (!success) {
          console.log("Expected:", originalNormalized);
          console.log("Got:     ", decodedNormalized);
        }
        console.log("=====================");
      }

      return result;
    } catch (error) {
      return {
        success: false,
        error: error.message,
        original: text,
      };
    }
  }

  /**
   * Test multiple texts for roundtrip consistency
   * @param {string[]} texts - Array of texts to test
   * @param {boolean} verbose - Whether to show detailed output
   * @returns {Object} - Summary of all tests
   */
  testRoundtrip(texts, verbose = false) {
    const results = [];
    let passed = 0;
    let failed = 0;

    console.log(`\n🧪 Running roundtrip tests on ${texts.length} samples...\n`);

    for (let i = 0; i < texts.length; i++) {
      const result = this.roundtrip(texts[i], verbose);
      results.push(result);

      if (result.success) {
        passed++;
        if (!verbose) console.log(`✅ Test ${i + 1}: PASSED`);
      } else {
        failed++;
        if (!verbose) {
          console.log(`❌ Test ${i + 1}: FAILED`);
          console.log(`   Original: "${result.original}"`);
          console.log(`   Decoded:  "${result.decoded}"`);
          console.log(`   Error:    ${result.error || "Text mismatch"}`);
        }
      }
    }

    console.log(
      `\n📊 Summary: ${passed} passed, ${failed} failed (${(
        (passed / texts.length) *
        100
      ).toFixed(1)}% success rate)\n`
    );

    return {
      total: texts.length,
      passed,
      failed,
      successRate: (passed / texts.length) * 100,
      results,
    };
  }

  /**
   * Get vocabulary size
   * @returns {number}
   */
  getVocabSize() {
    return Object.keys(this.vocab).length;
  }

  /**
   * Get number of learned merges
   * @returns {number}
   */
  getMergesCount() {
    return this.merges.length;
  }

  /**
   * Get tokenizer statistics
   * @returns {Object}
   */
  getStats() {
    return {
      vocabSize: this.getVocabSize(),
      mergesCount: this.getMergesCount(),
      specialTokens: Object.keys(this.specialTokens),
      hasModel: this.merges.length > 0 && Object.keys(this.vocab).length > 0,
      dataDirectory: this.dataDir,
    };
  }
}
