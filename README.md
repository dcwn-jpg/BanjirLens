# 🌊 BanjirLens MY

AI flash-flood passability triage and 3D depth clearance visualizer for Malaysian drivers, built for the **ATOX × TAMAPUSC Malaysia AI Hackathon 2026**.

## Overview
BanjirLens MY estimates street floodwater depth from crowd-sourced or WhatsApp road photos using **Gemini Vision** anchored against standard **15 cm JKR concrete road kerbs** and vehicle wheel hubs, then evaluates vehicle-specific hydrolock risk and itemized repair exposure in Ringgit Malaysia (RM).

## Key Features
- **Optical Depth Estimation (`/api/analyze`):** Structured JSON analysis via `@google/genai` (`gemini-3.8-flash`) with explicit confidence scoring and optical limitation warnings.
- **Deterministic Passability & Cost Engine:** Evaluates safe wading thresholds (`Motorcycle 15 cm`, `Hatchback/Sedan 20 cm`, `Crossover/SUV 35 cm`, `4x4 Pickup 70 cm`) with a 5 cm optical safety margin and a `<60%` low-confidence caution cap.
- **Calibrated 3D ADAS Clearance & Kerb Diorama:** Powered by **Hi3D** `.glb` assets rendered in `@google/model-viewer` at a locked side-elevation profile alongside an interactive 15 cm JKR kerb cross-section.
- **Driver Action Tools:** One-tap bilingual (BM/EN) WhatsApp alert copy and Google Maps bypass routing.

## Local Setup
1. Install dependencies:
   ```bash
   npm install