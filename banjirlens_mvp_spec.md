# BanjirLens MY — Hackathon MVP & Technical Specification

> **Event:** ATOX × TAMAPUSC Malaysia AI Hackathon 2026  
> **Venue:** Auditorium 3, Block C, Level 9, Asia Pacific University (APU), Kuala Lumpur  
> **Track:** Climate Resilience & Circular Cities (+ Hi3D Special Award Stack)  
> **Hard Submission Deadline:** Sunday, 6 December 2026, 12:00 NOON MYT (UTC+8)  
> **Builder Profile:** Solo full-stack developer (`GEMINI_API_KEY` ready; Hi3D workshop at 13:00–15:00 MYT today)

---

## 1. Executive Summary & Core Product Loop

**BanjirLens MY** is a mobile-first, single-screen AI flash-flood passability and 3D depth triage tool built for Klang Valley commuters, gig riders (Grab/Foodpanda/Lalamove), and fleet/building operators.

Instead of forcing drivers to film while driving or wait for slow municipal alerts, users drop in an existing **WhatsApp flood photo, social media screenshot, or street snapshot**, select their generic vehicle class (`Motorcycle`, `Hatchback / Sedan`, `Crossover / SUV`, or `4x4 Pickup`), and receive within 15 seconds:

1. **Optical Water-Depth Estimation (`cm`):** Multimodal Vision AI anchors water height against standard Malaysian street cues (e.g., 15 cm JKR concrete road kerbs, wheel rims, road signs, median barriers).
2. **Deterministic Vehicle Hydrolock Verdict:** Compares estimated water depth against vehicle safe wading clearance (`15 cm` to `70 cm`) and calculates an **itemized RM repair breakdown** (Engine Hydrolock + ECU & Wiring + Alternator) if breached.
3. **Interactive 3D Street-Flood Cross-Section (`Hi3D`):** Renders a rotatable 30-meter 3D street cutaway (`.glb`) visually showing whether the water line breaches the vehicle's front bumper air intake relative to the kerb and storm drain.
4. **One-Tap Action Handoff:** Copies a verified bilingual (`BM` + `EN`) WhatsApp group warning and provides a one-tap Google Maps bypass link.

---

## 2. Problem Statement, Market Gap & "Painkiller" Validation

### Why This Is a True Painkiller (Not a Vitamin)
* **High-Stakes Financial Loss:** Driving a standard hatchback/sedan into 30+ cm of floodwater causes engine hydrolock and floorboard ECU failure costing **RM 12,500+** (often uncovered without Special Perils insurance) and traps vehicles inside critical underpasses.
* **Zero Behavior Change Required:** Malaysian commuters already forward flood photos in neighborhood and office WhatsApp groups during daily 4:00 PM cloudbursts. BanjirLens turns ambiguous, rumor-filled photos into an immediate mechanical passability decision.
* **Where Human Eyes Fail (The Core Value Proposition):**
  1. **Empty Flooded Roads (No Car for Scale):** Without a sedan in the water, drivers cannot judge whether flat brown water over an underpass or junction is `12 cm` (safe) or `35 cm` (hydrolock).
  2. **The "Tall Vehicle Illusion":** Commuters see a photo of a lorry or 4x4 Hilux driving through floodwater and falsely assume *"jalan boleh lalu"*—failing to realize `38 cm` of water clears a Hilux (`70 cm` limit) while drowning a sedan (`20 cm` limit).
  3. **Misunderstood Mechanical Limits:** Drivers often assume water below headlight level is safe, unaware that low-mounted bumper air intakes and floor-pan ECUs fail at ~20–25 cm.
* **100% Live Stage Demo Closure:** Unlike physical repair/3D-print concepts that require external shipping, the entire loop executes live in-browser in under 15 seconds on a sunny Sunday.

### Competitive Landscape & Edge (Late-2026 Malaysian Context)

| Existing Solution | What It Does | Critical Gap | BanjirLens MY Edge |
| :--- | :--- | :--- | :--- |
| **MySiren (MCMC / NADMA)** *(Nov–Dec 2026 rollout)* | Cell Broadcast disaster alerts to phones inside an active flood zone. | **Geofence Blind Spot:** As seen in the 1–3 Dec 2026 Shah Alam/Selangor floods, drivers commuting *from* KL *into* a flooded zone receive zero advance warning. | Works remotely on any forwarded photo before the driver enters the flooded stretch. |
| **Waze / Google Maps** | Crowdsourced hazard pins and broad road closures. | **No Depth or Vehicle Context:** Cannot distinguish a 5 cm puddle from a 40 cm underpass trap, frequently misrouting sedans. | Computes **vehicle-specific wading clearance** from visual street anchors. |
| **DID Public InfoBanjir** | River-basin telemetry gauges. | **River-Level, Not Asphalt-Level:** Does not measure localized flash-flood pooling on specific streets or underpasses. | Gives street-level, 30m–50m asphalt passability right in front of the driver. |
| **WhatsApp / Social Media** | Raw user photos and clips during storms. | **Rumor & Guesswork:** Blurry night photos, split-screen social clips, and conflicting opinions cause costly mistakes. | Standardizes raw photos into a verified depth estimate, confidence score, and structured BM/EN alert. |

---

## 3. Curated Dataset & Image Audit (From Uploaded Assets)

We have curated **7 real Malaysian flood images** uploaded in this session. To avoid the "sedan-in-water spoiler" (where a half-submerged sedan makes depth visually obvious without AI), map these specific images into **`public/presets/`** and **`public/test-suite/`** as follows:

| Uploaded Filename | Target Path in Repo | Role in MVP & Demo | Visual Anchors & Expected Output |
| :--- | :--- | :--- | :--- |
| **`Klang_Valley_Empty_Road.jpg`** *(KL elevated walkway / No Parking sign)* | `public/presets/kl-city.jpg` | **Preset 1 (Primary Stage Demo — Empty Road):** Shows a flooded KL street beneath a pedestrian bridge with **no passenger cars in the water**, only a submerged kerb and a red-and-white `No Parking` sign pole. | **Proves AI Value:** Human eyes have no car for scale. Vision AI anchors on the submerged `15 cm` JKR kerb and standard sign-pole height $\rightarrow$ estimates **`~32 cm`** $\rightarrow$ `DO NOT CROSS` for Motorcycle/Sedan, `PROCEED WITH CAUTION` for SUV, `SAFE` for 4x4. |
| **`Shah-Alam-lorry.jpg`** *(Red & white box lorries in Shah Alam flood)* | `public/presets/shah-alam-lorry.jpg` | **Preset 2 (Primary Stage Demo — Tall Vehicle Illusion):** Shows commercial box lorries driving through deep floodwater with a brick/concrete kerb in the foreground. | **Proves Vehicle Toggle:** Commuters see lorries moving and think it's passable. AI measures water covering the lorry's lower bumper/wheel hub + submerged `15 cm` kerb $\rightarrow$ estimates **`~38 cm`** $\rightarrow$ `SAFE` for 4x4, flips to `DO NOT CROSS` for Sedan/SUV on stage. |
| **`Klang_Valley_Empty_Road_2.jpeg`** *(KFC drive-thru & apartment complex flood)* | `public/presets/suburban-commercial.jpg` | **Preset 3 (Commercial/Shoplot Flood):** Wide flooded commercial lot with concrete kerbs, signboards, and a standing pedestrian near the KFC walkway. | **Clean Wide-Angle Test:** Anchors on submerged kerbs, signage bases, and walkway step height $\rightarrow$ estimates **`~28 cm`**. |
| **`Shah_Alam_Blurry_Late_Night_Flood.jpg`** *(Dark night flood with tail lights & glare)* | `public/presets/night-stress-test.jpg` | **Preset 4 (AI Transparency & Limitation Demo):** Dark, blurry nighttime flood photo with strong water reflections and partially submerged vehicles. | **Rubric Booster (AI Limitations):** Demonstrates honest uncertainty handling—flags **`Low Confidence (48%)`** and triggers the amber warning about night glare and low visibility rather than hallucinating precision. |
| **`benjrit-socmed-stress-test.jpg`** *(Split-screen social media storm screenshot)* | `public/test-suite/socmed-split.jpg` | **Saturday Testing Suite:** Tests real-world messy social media screenshots (heavy rain streak + split-frame UI). | Used to document Saturday testing robustness and multi-frame limitations in the pitch deck. |
| **`shah_alam_lorry_flooded.jpeg`** *(Highway underpass with stalled dark sedan & people pushing)* | `public/test-suite/highway-stalled.jpg` | **Pitch Slide 2 Evidence Photo:** Real visual proof of what happens when sedans misjudge underpass floodwater alongside elevated highway traffic. | Powerful problem-evidence visual for Slide 2 of the presentation deck (cropped/anonymized). |
| **`apu-campus-dry.jpg`** *(To be snapped at APU Block C during lunch)* | `public/presets/apu-dry.jpg` | **Live Calibration Preset:** Dry campus road curb and storm drain grate snapped on-site today. | Proves live optical anchor detection (`0 cm` water, `15 cm` JKR kerb detected) on an unseen local photo. |

---

## 4. UI / UX Architecture & Design Tokens

### Visual Theme (Dark-Slate High-Contrast Safety UI)
* **App Background:** `#0B1120` (Deep Slate Navy)
* **Card Surfaces:** `#161F30` with `1px solid #263248` border
* **Active Vehicle Pill:** `#38BDF8` / `#7DD3FC` (Sky Blue glow)
* **Critical Hazard (`DO NOT CROSS`):** `#7F1D1D` surface with `#EF4444` border/accent
* **Caution (`PROCEED WITH CAUTION`):** `#78350F` surface with `#F59E0B` border/accent
* **Safe (`SAFE TO PASS`):** `#064E3B` surface with `#10B981` border/accent
* **Primary WhatsApp Action:** `#10B981` (Emerald Green)

### Responsive Layout Hierarchy
* **Desktop / Projector View (2-Column Grid):**
  * **Header Bar:** `BanjirLens MY` logo + 1-click preset pills (`KL City`, `Shah Alam Lorry`, `Suburban Lot`, `Night Stress Test`, `APU Dry`).
  * **Top Selector Strip:** 4 generic vehicle pills (`Motorcycle 15cm`, `Hatchback / Sedan 20cm`, `Crossover / SUV 35cm`, `4x4 Pickup 70cm`). Tapping any pill recalculates the verdict, itemized damage, and 3D highlight **instantly client-side (`0 ms`)** without re-calling the Vision API.
  * **Left Column:** Uploaded/preset flood photo with optical anchor tags (`Submerged Kerb >15cm`, `Lorry Wheel Hub Reference`), confidence pill, upload dropzone, and a compact **AI Limitation** footer note.
  * **Right Column (Top to Bottom):**
    1. **Passability Verdict Banner:** Status headline, `Est. Depth (cm)` vs. `Safe Limit (cm)`, and **Itemized Damage Sum** (e.g., `Engine Hydrolock: RM 7,500 + ECU & Wiring: RM 3,500 + Alternator: RM 1,500 = RM 12,500`).
    2. **Interactive 3D Street-Flood Cross-Section (`30m Stretch`):** Generous `@google/model-viewer` canvas (`h-[380px]` desktop / `h-72` mobile) rendering the Hi3D `.glb` cutaway model with rotation/zoom controls.
    3. **Action Row:** `Copy WhatsApp Alert (BM/EN)` + `Open Safe Bypass in Google Maps`.
* **Mobile Viewport (`< 768px`):** Stacks **Passability Verdict Banner** immediately beneath the 2×2 vehicle selector so drivers see `DO NOT CROSS` without scrolling, followed by the 3D cross-section, optical anchors + AI limitation card, and sticky bottom action buttons.

---

## 5. Deterministic Vehicle Physics & Itemized Cost Engine (`vehiclePhysics.ts`)

Keep all safety rules and Ringgit math deterministic in TypeScript (never let the LLM calculate numbers):

```typescript
export type VehicleId = 'motorcycle' | 'sedan' | 'suv' | 'pickup';

export interface VehicleSpec {
  id: VehicleId;
  label: string;
  examples: string;
  safeLimitCm: number;
  cautionLimitCm: number;
  totalDamageRm: number;
  damageBreakdown: { component: string; costRm: number }[];
}

export const VEHICLE_SPECS: Record<VehicleId, VehicleSpec> = {
  motorcycle: {
    id: 'motorcycle',
    label: 'Motorcycle',
    examples: 'Kapcai / Scooter',
    safeLimitCm: 15,
    cautionLimitCm: 20,
    totalDamageRm: 1800,
    damageBreakdown: [
      { component: 'Engine Top-Overhaul', costRm: 1100 },
      { component: 'Starter & Wiring Harness', costRm: 450 },
      { component: 'Exhaust & Airbox Flush', costRm: 250 },
    ],
  },
  sedan: {
    id: 'sedan',
    label: 'Hatchback / Sedan',
    examples: 'Myvi / Bezza / City / Vios',
    safeLimitCm: 20,
    cautionLimitCm: 25,
    totalDamageRm: 12500,
    damageBreakdown: [
      { component: 'Engine Hydrolock', costRm: 7500 },
      { component: 'Floor ECU & Wiring', costRm: 3500 },
      { component: 'Alternator & Interior', costRm: 1500 },
    ],
  },
  suv: {
    id: 'suv',
    label: 'Crossover / SUV',
    examples: 'X50 / Ativa / HR-V',
    safeLimitCm: 35,
    cautionLimitCm: 42,
    totalDamageRm: 16500,
    damageBreakdown: [
      { component: 'Engine Hydrolock', costRm: 9500 },
      { component: 'ECU & ADAS Sensors', costRm: 4500 },
      { component: 'Alternator & Electronics', costRm: 2500 },
    ],
  },
  pickup: {
    id: 'pickup',
    label: '4x4 Pickup',
    examples: 'Hilux / Triton / Ranger',
    safeLimitCm: 70,
    cautionLimitCm: 80,
    totalDamageRm: 22000,
    damageBreakdown: [
      { component: 'Diesel Injection & Block', costRm: 13000 },
      { component: 'ECU & 4WD Modules', costRm: 5500 },
      { component: 'Alternator & Wiring', costRm: 3500 },
    ],
  },
};
```

---

## 6. Gemini Vision API Contract (`/api/analyze/route.ts`)

* **Model:** `gemini-2.5-flash` via `@google/genai` (using free-tier `GEMINI_API_KEY`).
* **Offline Demo Safety:** Presets load cached JSON instantaneously (`0 ms`); custom uploaded photos call `/api/analyze` with strict `responseSchema` enforcement:

```json
{
  "estimatedDepthCm": 34,
  "confidencePercent": 91,
  "confidenceLevel": "HIGH",
  "anchors": [
    { "label": "Standard JKR Road Kerb (~15cm)", "observation": "Fully submerged below turbid water line" },
    { "label": "Commercial Lorry Wheel Hub", "observation": "Lower 35% of tire sidewall submerged (~38cm)" }
  ],
  "floodTier": "MID",
  "limitationNote": "Optical estimate based on visible street landmarks; murky water may conceal open drains or potholes.",
  "summaryBm": "Amaran Banjir Kilat: Anggaran kedalaman air ~34cm. Tidak selamat untuk motosikal & kereta sedan.",
  "summaryEn": "Flash Flood Warning: Est. water depth ~34cm. Impassable for motorcycles & sedans."
}
```

---

## 7. Hi3D Integration & Award-Stacking Strategy (13:00–15:00 Workshop)

* **Goal:** Generate **3 local `.glb` cutaway models** during today's Hi3D Creator Workshop (`flood-low.glb` for `<18 cm`, `flood-mid.glb` for `18–45 cm`, `flood-high.glb` for `>45 cm`) and drop them into `public/models/`.
* **Workshop Submission:** Upload your cleanest 3D street-flood cross-section model to **`https://portfolio.attrax.ai/hi3d`** before **Sunday, 6 December, 12:00 noon MYT** to qualify for the **RM 500 Hi3D Special Award** alongside main placement/Social Impact awards.
* **Prompt Template for Hi3D / Hi3D Agent:**
  > *"Isometric 3D architectural cross-section of a 30-meter flooded Malaysian asphalt road stretch with a submerged 15cm concrete kerb, metal storm drain grate, a 34cm deep translucent blue-brown floodwater layer reaching the front bumper air intake of a scaled silver hatchback car, clean technical CAD visualization style"*

---

## 8. Hackathon Rubric & Submission Checklist

### Judging Rubric Alignment (100% Total)
* **Local Need & Potential Impact (30%):** Anchored to Dec 2026 Shah Alam/Selangor flash floods, MySiren's commuter geofence gap, DBKL's 14 KL hotspots, and JKR 15 cm kerb engineering standards.
* **Innovation & Creativity (20%):** Converts non-car street landmarks in WhatsApp photos into vehicle-specific wading physics and an interactive 30m 3D street cross-section.
* **AI Integration (20%):** Structured Gemini Vision anchor extraction + deterministic clearance rules + Hi3D spatial `.glb` visualization + explicit confidence & optical limitation disclosures.
* **Prototype Execution (20%):** Fully functional single-screen web app validated on Saturday afternoon with real flood photos, an APU campus calibration photo, and 5–8 fellow APU commuters logging usability feedback.
* **Presentation & Pitch (10%):** 3-minute pitch + 3-minute Q&A backed by a 60-second local MP4 demo backup and clear B2B2C commercialization path (Malaysian motor insurers & logistics fleets).

### Mandatory Sunday Deliverables (Before 12:00 NOON MYT, 6 Dec 2026)
1. **Attrax Demo Submission** (working prototype link + demo video backup)
2. **Project & PPT Submission** (slides + PDF backup + model/data/image source disclosures)
3. **Hi3D Workshop Demo Submission** (`https://portfolio.attrax.ai/hi3d`)

### Reference Links
## 1. Hackathon, Organisers & Speakers

* **Event Registration & Track Details:** [ATOX x TAMAPUSC Malaysia AI Hackathon 2026 (Luma)](https://luma.com/jaj86dvg)
* **Hi3D Platform & Model Workspace:** [Hi3D Explore](https://www.hi3d.ai/explore)
* **Hi3D Workshop Demo Submission Portal:** [ATOX / Attrax Hi3D Portal](https://www.google.com/search?q=https://portfolio.attrax.ai/hi3d)
* **Saturday Morning Speaker — Ts. Dr. Law Foong Li (APU School of Computing & RM105,000 Daikin Electronics Devices Grant):** [APU Industry Research Grant Announcement](https://www.apu.edu.my/news/apu-researchers-secure-rm399720-industry-and-international-research-grants)
* **Saturday Morning Speaker — Ms. Samantha Tang (Cradle Fund Sdn Bhd, Grants & ASEAN Ecosystem Development):** [Microsoft Tech Community Judge Profile](https://techcommunity.microsoft.com/blog/studentdeveloperblog/introducing-the-2025-imagine-cup-semifinals-judges/4363270) and [ITEC SEA Judge Profile](https://itecsea.com/judges/samantha-tang)

## 2. December 2026 Shah Alam & Klang Flash Floods and MySiren Gaps

* **MySiren Operational Status & Local Council Activation Delays (Dec 3, 2026):** [New Straits Times — MySiren ready for use, but local councils yet to complete requirements](https://www.nst.com.my/news/nation/2026/12/1592269/mysiren-ready-use-local-councils-yet-complete-requirements-says-fahmi)
* **MySiren Localised Alert Protocol Gaps During Shah Alam Floods (Dec 4, 2026):** [The Malaysian Reserve — MySiren alert protocols still being worked out amid Shah Alam floods](https://themalaysianreserve.com/2026/12/04/mysiren-alert-protocols-still-being-worked-out-amid-shah-alam-floods/)
* **Jalan Sungai Rasau (Seksyen 16, Shah Alam) & Klang Traffic Disruption (Dec 1, 2026):** [The Edge Malaysia / Bernama — Flash floods disrupt traffic in several areas in Shah Alam, Klang](https://theedgemalaysia.com/node/828125)
* **Setia Alam, Bukit Raja & Jalan Sungai Rasau Flood Response (Dec 3, 2026):** [The Star — Setia Alam floods flag response lapse](https://www.thestar.com.my/metro/metro-news/2026/12/03/setia-alam-floods-flag-response-lapse)

## 3. Kuala Lumpur Flash-Flood Hotspots & Urban Climate Policy

* **KL's 14 Active Flash-Flood Hotspots (Jalan Sultan Azlan Shah, Lebuhraya Sultan Iskandar, Bulatan Datuk Onn):** [Astro Awani — DBKL kenal pasti 14 lokasi hotspot banjir kilat](https://www.astroawani.com/berita-malaysia/dbkl-kenal-pasti-14-lokasi-hotspot-banjir-kilat-laksana-mitigasi)
* **Federal Territories Department (JWP) Hotspot Mitigation Target:** [Malay Mail — KL has 14 flash flood hotspots](https://www.malaymail.com/news/malaysia/2026/10/28/kl-has-14-flash-flood-hotspots-the-ft-dept-wants-to-bring-that-down-to-10-by-end-2026/240959)
* **DBKL Climate Adaptation & Flood Protection Framework:** [DBKL — Kuala Lumpur Climate Action Plan 2050 (KLCAP2050)](https://www.dbkl.gov.my/en/penerbitan-dan-laporan/kuala-lumpur-climate-action-plan-2050)

## 4. Malaysian Road Kerb Standards & Flood Vehicle Damage Benchmarks

* **JKR Standard Concrete Road Kerb Specifications (150 mm / 15 cm Standard Height):** [MS Pipe Industries — Road Kerb JKR Standard Dimensions](https://www.mspipe.com.my/showproducts/productid/4045200/)
* **Malaysian Flooded Car Component Repair Costs (Engine Hydrolock RM12k–RM25k, ECU & Wiring RM5k–RM18k, Interior RM1.5k–RM4.5k) & Special Perils Insurance Rates:** [Motorist Malaysia — Special Perils add-on: Is flood coverage worth it in Malaysia?](https://www.motorist.my/article/6200/special-perils-add-on-is-flood-coverage-worth-it-in-malaysia)
* **Malaysian Flooded Vehicle Claim & Assessment Guidelines:** [Motorist Malaysia — Flooded Car Malaysia: 7 Essential Steps](https://www.motorist.my/article/6456/flooded-car-malaysia-7-essential-steps)

## 5. Open-Licensed Dataset Images & Technical Documentation

* **Public Domain Malaysia Flood Street Photo (`Flood_13_Dec_2007_Mentakab.jpg`):** [Wikimedia Commons File Page](https://commons.wikimedia.org/wiki/File:Flood_13_Dec_2007_Mentakab.jpg)
* **Malaysia Floods Open Image Repository (`Banjir_1.jpg` & Regional Archive):** [Wikimedia Commons — Category: Floods in Malaysia](https://commons.wikimedia.org/wiki/Category:Floods_in_Malaysia)
* **Gemini Vision Structured JSON Schema Documentation:** [Google AI Studio — Structured Outputs Docs](https://ai.google.dev/gemini-api/docs/structured-output)