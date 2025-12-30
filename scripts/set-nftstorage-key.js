#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { request } = require('undici');

const ENV_PATH = path.join(__dirname, '..', '.env');

function normalizeToken(s) {
  if (!s) return '';
  s = s.trim();
  // remove surrounding quotes if present
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    s = s.slice(1, -1);
  }
  return s.trim();
}

function maskToken(t) {
  if (!t) return '';
  if (t.length <= 12) return t.replace(/.(?=.{4})/g, '*');
  return t.slice(0,6) + '...' + t.slice(-6);
}

function writeEnvToken(token) {
  let env = '';
  if (fs.existsSync(ENV_PATH)) env = fs.readFileSync(ENV_PATH, 'utf8');
  const keyLine = `NFT_STORAGE_KEY="${token}"`;
  if (/^NFT_STORAGE_KEY=.*/m.test(env)) {
    env = env.replace(/^NFT_STORAGE_KEY=.*$/m, keyLine);
  } else {
    if (env.length && !env.endsWith('\n')) env += '\n';
    env += keyLine + '\n';
  }
  fs.writeFileSync(ENV_PATH, env, 'utf8');
}

async function promptAndSave() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const question = (q) => new Promise((res) => rl.question(q, res));

  console.log('This will save your NFT.Storage API key to `.env` in this project. The key is kept locally.');
  const input = await question('Paste your NFT.Storage API key (paste then Enter): ');
  rl.close();

  const token = normalizeToken(input);
  if (!token) {
    console.error('No token provided — aborting.');
    process.exit(1);
  }

  writeEnvToken(token);
  console.log('Saved NFT_STORAGE_KEY to `.env`.');
  console.log(`Token summary: length=${token.length} chars, masked=${maskToken(token)}`);
  // Validate the token immediately and inform the user
  try {
    const res = await request('https://api.nft.storage/', { method: 'GET', headers: { Authorization: `Bearer ${token}` } });
    if (res.statusCode >= 200 && res.statusCode < 300) {
      console.log('API key validated: OK.');
      console.log('You can now run: npm run upload:nftstorage');
      return;
    }
    const text = await res.body.text().catch(() => '');
    let parsed;
    try { parsed = JSON.parse(text); } catch (e) { parsed = null; }
    const msg = parsed && parsed.error && parsed.error.message ? parsed.error.message : text || `HTTP ${res.statusCode}`;
    console.error('API key validation failed:', msg);
    console.error('The key was saved to `.env`, but appears invalid. Please generate a new API key at https://nft.storage and run `npm run set:nftkey` again.');
    process.exitCode = 1;
  } catch (e) {
    console.error('API key validation error:', e && e.message ? e.message : e);
    console.error('The key was saved to `.env`. If you experience issues, try creating a new key at https://nft.storage and run `npm run set:nftkey` again.');
    process.exitCode = 1;
  }
  console.log('You can now run: npm run upload:nftstorage');
}

promptAndSave().catch((e) => {
  console.error('Error:', e && e.message ? e.message : e);
  process.exit(1);
});
