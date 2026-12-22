# PerfectByte ⚡
> **Local file tools with optional Gemini planning**

[![Live Production Demo](https://img.shields.io/badge/Live%20Demo-Vercel-black.svg?style=for-the-badge&logo=vercel)](https://perfectbyte.vercel.app)
[![GitHub Repo](https://img.shields.io/badge/GitHub-Repository-181717.svg?style=for-the-badge&logo=github)](https://github.com/dheerajeshwar32/PerfectByte)

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react)]()
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript)]()
[![WASM](https://img.shields.io/badge/WebAssembly-jsquash-654FF0?logo=webassembly)]()
[![PWA](https://img.shields.io/badge/PWA-Offline%20Ready-5A0FC8?logo=pwa)]()

> 🌐 **Live Application**: [https://perfectbyte.vercel.app](https://perfectbyte.vercel.app)

---

## 🌟 Overview

**PerfectByte** is a local-first, privacy-engineered web suite for precision compression, image conversion, and PDF management. Traditional compression tools upload sensitive documents and photos to external cloud servers, exposing user data to third parties and network latency. PerfectByte executes 100% of image manipulation and document processing locally inside your browser using sandboxed **WebAssembly (WASM)** and **HTML5 Canvas** hardware acceleration.

---

## ✨ Features

- 🏛️ **Target Size Compressor**: Optimise images and PDFs for a size limit (e.g. 50 KB, 100 KB, 200 KB) with precision binary search and safety margins tailored for strict government, university, and employment portals.
- 📦 **Bulk WebP Optimizer**: Compress high-volume directories of images in parallel with instant client-side ZIP packaging via JSZip.
- 🔄 **Format Converter**: Seamlessly convert between WebP, PNG, JPEG, and AVIF in the browser using `@jsquash` WASM encoders.
- 📐 **Pixel-Perfect Resizer**: Scale dimensions with locked aspect ratios and live visual previews.
- 📑 **PDF Studio**: Split, merge, rasterize, compress, and strip blank pages with zero server upload.
- 🤖 **AI Command Center**: Natural language assistant powered by Google Gemini that translates conversational prompts (e.g., *"compress this PDF to 100KB"*) into client-side function executions.
- 📴 **Offline PWA**: The service worker caches local tools, WASM codecs and Latin WOFF2 fonts. AI planning requires a connection.

---

## Working with images

- Use the side cards or arrow keys to preview a tool, then choose its settings. The dock opens a tool directly. Search with Ctrl+K or ⌘K.
- Open **Detail check** after compressing an image to compare real 25, 50, 100 and 200 KB exports. The 34 dB guide compares RGB previews up to 640 pixels on white. Inspect text and textures at full size before choosing an export.
- Select **Continue editing** or open **Image workflow** in search. A workflow can crop, fit or stretch an image, resize it and export JPEG or WebP. The workflow keeps the requested dimensions and flags a missed file limit. Outputs are limited to 16 megapixels, with a maximum of 16,000 pixels per side.
- Use Undo and Redo to inspect each processing stage. The active image and intermediate files stay in the current tab. Changing settings clears the stages. Ending or replacing the workflow, clearing history or reloading the page releases the active workflow. Saved settings and a favorite size limit persist in local storage until removed.

## 🔬 How the Precision Algorithm Works

### 1. Decimal Target Standard & Safety Margin
PerfectByte counts 1 KB as 1,000 bytes. It aims slightly below the selected limit when possible and checks the final byte count. A receiving portal may impose other requirements.

### 2. Already-Under-Target Guard
Small PDFs and images that already match the requested format may pass through unchanged, including their metadata. An explicit format change always runs the encoder.

### 3. Two-Stage Fallback Strategy
- **Stage 1 (Quality Search)**: Performs binary search across encoding quality levels down to a strict $0.15$ quality floor at native image resolution. Tracks the highest quality result that satisfies $\text{size} \le \text{target}$.
- **Stage 2 (Adaptive Resolution Scaling)**: If the quality floor at full resolution cannot reach the target size, the engine dynamically downscales resolution ($0.85 \to 0.70 \to 0.55 \to 0.40 \to 0.25 \to 0.15$) and searches quality again.
- The result shows any amount over the limit. If a compressed PDF would be larger, the app keeps the original. PDF Studio can remove document information and XMP references. It does not redact content, comments or embedded files.

---

## 🔒 Privacy & Architecture

| Processing Domain | Where It Runs | Data Sent Across Network |
|---|---|---|
| **File Compression & Conversion** | Client Browser (WASM / CPU) | **Zero bytes** (Never leaves your device) |
| **PDF Manipulation & Merging** | Client Browser (pdf-lib / pdfjs) | **Zero bytes** (Never leaves your device) |
| **History & Analytics** | Browser localStorage and Vercel Analytics | Up to 50 records with names, sizes, dates and tools remain local. Vercel receives website usage events outside local preview. |
| **AI Command** | Vercel API, Google Gemini and Upstash | Command text, numbered file identifiers, types, sizes, dimensions and page counts go to Gemini. Upstash uses the client IP for rate limiting. |

---

## 🛠️ Tech Stack

- **Framework**: [React 19](https://react.dev/), [TypeScript](https://www.typescriptlang.org/), [Vite](https://vitejs.dev/)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/), [Framer Motion](https://www.framer.com/motion/)
- **Core Processing**:
  - `@jsquash/webp`, `@jsquash/jpeg`, `@jsquash/png`, `@jsquash/avif` (WebAssembly)
  - `pdf-lib` and `pdfjs-dist` (Local PDF manipulation)
  - `jszip` (Client-side batch archive generation)
- **Offline / PWA**: `vite-plugin-pwa`, `workbox`, `@fontsource/montserrat`
- **Serverless AI**: `fetch` (Gemini API via `/api/assistant.ts`), `@upstash/ratelimit`

---

## 🚀 Getting Started Locally

### Prerequisites
- Node.js 24 (tested on 24.14.1)
- npm or pnpm

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/dheerajeshwar32/PerfectByte.git
cd PerfectByte

# 2. Install dependencies
npm ci

# 3. Configure environment variables (optional for AI mode)
cp .env.example .env
# Set GEMINI_API_KEY in the local environment for AI testing

# 4. Start local development server
npm run dev

# For the serverless AI endpoint use the Vercel CLI instead of Vite alone
vercel dev
```

### Build & Lint

```bash
# Run ESLint validation
npm run lint
npm run typecheck
npm test

# Production TypeScript compile & Vite bundle
npm run build

# Preview production build locally
npm run preview
```

---

## 📄 License
MIT © [Nagula Dheeraj Eshwar Prudhvi](https://github.com/dheerajeshwar32)

## AI deployment

Set `GEMINI_API_KEY`, `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` in the preview and production environments. AI planning returns 503 without the shared limiter or during a limiter outage. Local development uses an in-memory fallback. The default allows five requests per IP per minute and the provider request times out after 20 seconds. Configure a provider quota and billing alerts for your budget before enabling public traffic. Verify the deployed route with a synthetic file.

Run `npm run test:e2e` after building. Chrome is required. Browser tests intercept AI calls locally.

For additional UI checks, install the Playwright browsers with `npx playwright install firefox webkit`. Run `npm run test:studio` for Firefox, WebKit and an installed Microsoft Edge, or select one with `npm run test:studio -- --project=webkit`. On machines using a project-local browser cache, set `PLAYWRIGHT_BROWSERS_PATH` to the same directory for installation and testing. These checks cover the home presets, comparison preview, image framing, keyboard controls, file downloads and the mobile dock. Playwright WebKit is a browser engine test. Physical Safari and native share sheets still need separate verification.
