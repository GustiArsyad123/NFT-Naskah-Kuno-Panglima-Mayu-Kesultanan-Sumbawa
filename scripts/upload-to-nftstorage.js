#!/usr/bin/env node
/*
  scripts/upload-to-nftstorage.js
  Uploads `assets/` and generated metadata to nft.storage and prints final METADATA_BASE CID.

  Usage:
    - Create an API key at https://nft.storage and set `NFT_STORAGE_KEY` in your `.env`.
    - Run: `node scripts/upload-to-nftstorage.js`

  The script:
    1) Uploads files under `assets/` and returns ASSETS_CID
    2) Rewrites `metadata/*.json` image fields to point at `ipfs://<ASSETS_CID>/assets/X.svg`
       and writes updated files to `metadata_out/`
    3) Uploads `metadata_out/` and prints METADATA_CID and METADATA_BASE

  NOTE: This script writes to `metadata_out/`. It does NOT overwrite your original `metadata/`.
*/

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const glob = require('glob');
const mime = require('mime');
const FormData = require('form-data');
const { request } = require('undici');
const { spawn } = require('child_process');

const ASSETS_DIR = path.join(__dirname, '..', 'assets');
const METADATA_DIR = path.join(__dirname, '..', 'metadata');
const OUT_DIR = path.join(__dirname, '..', 'metadata_out');

async function uploadDirectoryHttp(apiKey, baseDir, basePathInUpload) {
  const pattern = path.join(baseDir, '**');
  const files = glob.sync(pattern, { nodir: true });

  const form = new FormData();
  for (const fp of files) {
    const rel = path.relative(baseDir, fp).replace(/\\/g, '/');
    // include the desired path in the filename so nft.storage will preserve structure
    const uploadPath = path.posix.join(basePathInUpload, rel);
    const stream = fs.createReadStream(fp);
    form.append('file', stream, { filename: uploadPath });
  }

  // Use undici to POST form-data to nft.storage API
  const headers = form.getHeaders();
  headers.Authorization = `Bearer ${apiKey}`;

  // undici's request accepts body as form stream
  const res = await request('https://api.nft.storage/upload', {
    method: 'POST',
    body: form,
    headers
  });

  if (res.statusCode < 200 || res.statusCode >= 300) {
    const txt = await res.body.text().catch(() => '');
    throw new Error(`Upload failed: ${res.statusCode} ${txt}`);
  }

  const body = await res.body.text();
  let parsed;
  try { parsed = JSON.parse(body); } catch (e) { throw new Error('Invalid JSON response from nft.storage: ' + body); }
  if (!parsed || !parsed.value || !parsed.value.cid) throw new Error('Unexpected response: ' + body);
  return parsed.value.cid;
}

async function uploadDirectoryCurl(apiKey, baseDir, basePathInUpload) {
  const pattern = path.join(baseDir, '**');
  const files = glob.sync(pattern, { nodir: true });
  if (files.length === 0) throw new Error('No files to upload in ' + baseDir);

  const args = ['-4', '-sS', '-X', 'POST', 'https://api.nft.storage/upload', '-H', `Authorization: Bearer ${apiKey}`];
  for (const fp of files) {
    const rel = path.relative(baseDir, fp).replace(/\\/g, '/');
    const uploadPath = path.posix.join(basePathInUpload, rel);
    args.push('-F', `file=@${fp};filename=${uploadPath}`);
  }

  return new Promise((resolve, reject) => {
    const cp = spawn('curl', args);
    let out = '';
    let err = '';
    cp.stdout.on('data', (d) => { out += d.toString(); });
    cp.stderr.on('data', (d) => { err += d.toString(); });
    cp.on('error', (e) => reject(e));
    cp.on('close', (code) => {
      if (code !== 0) return reject(new Error('curl failed: ' + err));
      try {
        const parsed = JSON.parse(out);
        if (parsed && parsed.value && parsed.value.cid) return resolve(parsed.value.cid);
        return reject(new Error('Unexpected response from nft.storage: ' + out));
      } catch (e) {
        return reject(e);
      }
    });
  });
}

async function main() {
  const key = process.env.NFT_STORAGE_KEY;
  if (!key) {
    console.error('Set NFT_STORAGE_KEY in your .env (get it from https://nft.storage)');
    process.exit(1);
  }

  // Validate API key early to provide clearer errors
  async function validateApiKey(apiKey) {
    try {
      const res = await request('https://api.nft.storage/', { method: 'GET', headers: { Authorization: `Bearer ${apiKey}` } });
      // 200 is expected for a valid token; otherwise read body for error
      if (res.statusCode >= 200 && res.statusCode < 300) return true;
      const text = await res.body.text().catch(() => '');
      let parsed;
      try { parsed = JSON.parse(text); } catch (e) { parsed = null; }
      const msg = parsed && parsed.error && parsed.error.message ? parsed.error.message : text || `HTTP ${res.statusCode}`;
      throw new Error(msg);
    } catch (e) {
      throw new Error('NFT.Storage API key validation failed: ' + (e && e.message ? e.message : e));
    }
  }

  try {
    await validateApiKey(key);
  } catch (e) {
    console.error(e.message);
    console.error('Please re-check `NFT_STORAGE_KEY` in your .env (generate a new API key at https://nft.storage if needed).');
    process.exit(1);
  }

  // 1) Upload assets/
  console.log('Uploading assets/ to nft.storage (HTTP)...');
  let assetsCid;
  try {
    assetsCid = await uploadDirectoryHttp(key, ASSETS_DIR, 'assets');
  } catch (e) {
    console.warn('HTTP upload failed, trying curl -4 fallback:', e && e.message ? e.message : e);
    assetsCid = await uploadDirectoryCurl(key, ASSETS_DIR, 'assets');
  }
  console.log('Assets CID:', assetsCid);
  const assetsBase = `ipfs://${assetsCid}/assets/`;
  console.log('Assets base URI:', assetsBase);

  // 2) Prepare metadata_out/
  if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR);
  const metaFiles = glob.sync(path.join(METADATA_DIR, '*.json'));
  for (const mf of metaFiles) {
    const raw = await fs.promises.readFile(mf, 'utf8');
    let obj;
    try { obj = JSON.parse(raw); } catch (e) { console.warn('Skipping invalid JSON', mf); continue; }

    // Replace any ipfs://<CID>/assets/... or ipfs://<CID>/assets/... placeholders
    if (obj.image && typeof obj.image === 'string') {
      // If image contains 'assets/' just replace the leading ipfs://.../assets/ with assetsBase
      const newImage = obj.image.replace(/ipfs:\/\/[^\/]*(\/assets\/.*)$/i, (m, g1) => `${assetsBase}${g1.replace(/^\/assets\//, '')}`);
      // if replacement didn't match and image contains '<CID>' placeholder, just set to assetsBase + filename
      if (newImage === obj.image && obj.image.includes('<CID>')) {
        const name = path.basename(obj.image);
        obj.image = `${assetsBase}${name}`;
      } else {
        obj.image = newImage;
      }
    }

    const outFile = path.join(OUT_DIR, path.basename(mf));
    await fs.promises.writeFile(outFile, JSON.stringify(obj, null, 2), 'utf8');
    console.log('Wrote', outFile);
  }

  // 3) Upload metadata_out as 'metadata/' in IPFS
  console.log('Uploading metadata_out/ to nft.storage (HTTP)...');
  let metaCid;
  try {
    metaCid = await uploadDirectoryHttp(key, OUT_DIR, 'metadata');
  } catch (e) {
    console.warn('HTTP upload of metadata failed, trying curl -4 fallback:', e && e.message ? e.message : e);
    metaCid = await uploadDirectoryCurl(key, OUT_DIR, 'metadata');
  }
  console.log('Metadata CID:', metaCid);
  const metadataBase = `ipfs://${metaCid}/metadata/`;
  console.log('\nFINAL METADATA_BASE (set this in your .env):');
  console.log(metadataBase);

  console.log('\nAlso sample metadata URIs:');
  const outMetaFiles = glob.sync(path.join(OUT_DIR, '*.json'));
  outMetaFiles.forEach((f) => {
    console.log(metadataBase + path.basename(f));
  });

  console.log('\nDone. The script wrote updated metadata to `metadata_out/`.');
}

main().catch((err) => { console.error(err); process.exitCode = 1; });
