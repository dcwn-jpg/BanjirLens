# 🌊 BanjirLens MY

Flash-flood passability triage for Malaysian drivers. Pick a vehicle and a flood photo: an AI vision model estimates the water depth, fixed rules in code decide whether the road is passable and estimate the repair exposure, and a 3D view shows the water against the vehicle.

Built for the ATOX x TAMAPUSC Malaysia AI Hackathon 2026 (Climate Resilience & Circular Cities).

## How it works
- **Depth estimate:** Google Gemini reads a street photo and returns a depth range, confidence, anchors and limitations as structured JSON (`/api/analyze`).
- **Verdict and costs:** deterministic TypeScript (`src/lib/vehiclePhysics.ts`). The AI never calculates the verdict or the repair figures. Safe limits: motorcycle 15 cm, sedan 20 cm, SUV 35 cm, pickup 70 cm. A 5 cm margin applies, and results below 60% confidence use the worst-case depth and are never shown as safe.
- **3D view:** Hi3D-generated vehicle models in a three.js scene with a water plane and an optional measuring pole. A simple gauge view is also available.
- **Examples:** four example photos with cached Gemini outputs (`src/lib/captured-presets.json`), so the demo works offline.

## Setup
Requires Node 22 or newer.

    npm install
    cp .env.example .env.local   # then fill in the values
    npm run dev

Environment variables (never commit `.env.local`):

    GEMINI_API_KEY=
    GEMINI_MODEL=gemini-3.5-flash-lite
    GEMINI_FALLBACK_MODEL=gemini-3.8-flash

Refresh the example outputs (needs the dev server running):

    node scripts/capture-presets.mjs --only=<file>.jpg
    node scripts/apply-captured.mjs

## Tools and data
- Gemini API (depth estimation; free tier, so uploads may be used by Google to improve its products). Example outputs were captured with gemini-3.5-flash on 5-6 Dec 2026.
- Hi3D Agent for the vehicle and measuring-pole models, made during the Hi3D Creator Workshop.
- Antigravity CLI and Claude as coding and planning assistants.
- Example photos (Used for demonstration):
  - https://www.malaymail.com/news/malaysia/2026/12/02/selangor-activates-1161-relief-centres-puts-7677-personnel-on-flood-alert/245680 
  - https://www.facebook.com/thesundaily/videos/01-dec-2026-flash-floods-have-struck-parts-of-shah-alam-and-klang-tonight-causin/1161845446322509/
  - https://www.nst.com.my/news/nation/2026/12/1591146/recurring-floods-traffic-jams-push-klang-shah-alam-residents-breaking
  - https://commons.wikimedia.org/wiki/Category:Floods_in_Malaysia
  - https://thesun.my/news/malaysia-news/people-issues/flash-floods-hit-denai-alam-ttdi-and-other-klang-valley-areas/
  - https://www.thestar.com.my/news/nation/2021/12/18/floods-klang-valley-folks-share-experiences-on-social-media
- Repair costs are conservative estimates, not quotes.

## Limitations
Depth is an optical approximation. Murky water can hide open drains and potholes. Night glare, heavy rain, screenshots, collages and photos without a scale reference reduce reliability. The 3D view is illustrative. This is not an official warning and is not affiliated with MySiren, JPS or DBKL.