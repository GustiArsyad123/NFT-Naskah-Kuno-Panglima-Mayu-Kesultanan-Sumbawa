# Panglima Mayu — Naskah Kuno (NFT)

Proyek ini adalah scaffold sederhana untuk membuat koleksi NFT berisi 5 naskah milik pribadi keluarga Panglima Mayu:

- Manuskrip Lontara Bugis-Makassar
- Manuskrip Arab Melayu
- Manuskrip Arab
- Manuskrip Arab-Sumbawa
- Naskah Cetakan

Apa yang saya buat di repo ini:

- Placeholder artwork SVG di `assets/1.svg` .. `assets/5.svg`.
- Metadata JSON di `metadata/1.json` .. `metadata/5.json` (ganti `ipfs://<CID>` setelah Anda mengunggah assets ke IPFS).
- Smart contract ERC-721 (`contracts/PanglimaMayuNFT.sol`) dengan dukungan royalty ERC-2981.
- Hardhat scaffold dan skrip `scripts/deploy.js` serta `scripts/mint.js` untuk deploy dan mint (contoh ke jaringan `mumbai`).
- `.env.example` berisi variabel yang perlu diisi.

Quick start

1. Install dependencies:

```bash
npm install
```

2. Buat file `.env` berdasarkan `.env.example` dan isi `PRIVATE_KEY` serta `MUMBAI_RPC`.

3. Compile kontrak:

```bash
npm run compile
```

4. Deploy ke Mumbai (set `MUMBAI_RPC` and `PRIVATE_KEY` in `.env`):

```bash
npm run deploy:mumbai
```

5. Setelah mendapat `CONTRACT_ADDRESS`, isi pada `.env` dan set `METADATA_BASE` ke `ipfs://<CID>/metadata/` (unggah `assets` + `metadata` ke IPFS dulu).

6. Mint token placeholder (5 token):

```bash
npm run mint:mumbai
```

Tips upload ke IPFS

- Gunakan `nft.storage`, `Pinata`, atau `web3.storage` untuk mengunggah `assets` dan `metadata`. Setelah upload, dapatkan CID dan set `METADATA_BASE` ke `ipfs://<CID>/metadata/`.

Catatan hukum dan privasi

Naskah ini dicatat milik pribadi keluarga Panglima Mayu. Pastikan Anda memiliki izin untuk mendigitalisasi dan mendistribusikan salinan (meskipun hanya metadata/preview) sebelum listing/penjualan.

# NFT-Naskah-Kuno-Panglima-Mayu-Kesultanan-Sumbawa

NFT “Naskah Kuno Panglima Mayu – Kesultanan Sumbawa”
