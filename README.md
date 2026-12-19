# OncoGuard

**Zero-GPU 3D Structural Interpretation & Molecular Tumor Board (MTB) Decision Support Downstream of 2D NGS Reports**

> **Live Demo:** `[Add your Cloud Run / .ai.studio URL after publishing]`  
> **Scope Notice:** Research and Molecular Tumor Board (MTB) decision-support prototype only — not a diagnostic or clinical prescribing device.

---

## Overview

Clinical Next-Generation Sequencing (NGS) panels report somatic mutations as flat 2D strings (e.g., `EGFR p.T790M`), leaving Molecular Tumor Boards to manually piece together *why* a targeted therapy failed, whether a novel variant is structurally disruptive, and which next-generation inhibitors or recruiting trials fit the patient's profile.

**OncoGuard** bridges 2D genomics and 3D structural biophysics in the browser with **zero local GPU requirements**. It pairs deterministic **AlphaFold 3 + Biopython** pocket physics and live **AlphaFold DB / AlphaMissense** data with **Google Search–grounded Gemini synthesis**—ensuring that every quantitative structural metric is computed deterministically before any LLM generates clinical commentary.

---

## Key Capabilities

* **4-State AlphaFold 3 Proof-of-Concept Audit:** Pre-computed `WT_apo`, `WT + Ligand`, `Mutant_apo`, and `Mutant + Ligand` structural audits (`EGFR T790M + Erlotinib`, `ABL1 T315I`) visualizing heavy-atom steric clashes, buried pocket SASA loss, pocket volume constriction, and local-vs-global QC divergence.
* **Live Target Lookup (Any Human Protein):** Keyless, real-time retrieval of **AlphaFold 2 DB** 3D structures, biophysical substitution deltas (BLOSUM62, charge, hydrophobicity, volume, 5 Å neighbor shell), and live **AlphaMissense** pathogenicity scores directly from EMBL-EBI.
* **AlphaMissense Pathogenicity & 3D Coloring:** Displays exact variant pathogenicity scores (`0.000–1.000`), mean per-residue mutational sensitivity, a 19-amino-acid mutational heatmap strip, and an interactive **`Color: pLDDT | AlphaMissense`** 3D cartoon toggle.
* **2D NGS Report → 3D Auto-Triage:** Paste de-identified clinical NGS report text (or use one-click sample reports) to extract gene, UniProt ID, variant, and failing therapy server-side and immediately launch the corresponding 3D structural audit.
* **Live Recruiting Trials (`ClinicalTrials.gov`):** Fetches active, recruiting clinical trials matching the active gene/variant with direct links to trial registries.
* **Grounded MTB Clinical Brief (`Gemini + Google Search`):** Synthesizes OncoGuard's locked deterministic structural metrics with real-time oncology literature (OncoKB, NCCN, FDA labels, PubMed) and clickable web citations, with an audience toggle for **Clinical Oncologist** vs. **Structural Biologist**.
* **One-Click MTB Report Export:** Exports a clean, print-ready HTML/PDF report (`OncoGuard_MTB_Brief.html`) embedding the captured 3D WebGL clash snapshot, biophysics metrics, AlphaMissense data, recruiting trials, and grounded Clinical Brief.

---

## How to Navigate the Web Tool

OncoGuard is organized as a **4-tab clinical workbench** so you can inspect the 3D physics immediately without scrolling through dense walls of text.

### Top Bar & Quick Controls
* **Mode Switch (`4-State PoC` | `Live Target`):** Switch between validated 4-state AlphaFold 3 drug-binding benchmarks and live on-demand lookups for any UniProt target.
* **Quick-Switch Demo Presets (Case Strip):** Jump directly into:
  1. **`EGFR T790M · 3D Clash (PoC)`** — Validated 4-state AlphaFold 3 resistance benchmark.
  2. **`BRAF V600E · Live AF2 + AlphaMissense`** — Live AlphaFold 2 DB + AlphaMissense + trials lookup (`P15056`).
  3. **`Try 2D NGS Auto-Triage`** — Opens the NGS extraction modal pre-loaded with a sample clinical snippet.
* **`Import 2D NGS`:** Opens the 2D NGS Report parser modal. Select **Sample 1 (NSCLC EGFR T790M)** or **Sample 2 (Melanoma BRAF V600E)**—or paste your own de-identified report text—and click **`Extract & Launch 3D Audit →`** to auto-populate and run the full pipeline.
* **`Security` Shield Icon:** Opens the **Security & AI Safety** modal detailing OncoGuard's server-side proxy, rate limiting, deterministic grounding, and privacy safeguards.
* **`Export Brief`:** Generates a printable view and downloadable `OncoGuard_MTB_Brief.html` containing all tabs plus the cached 3D molecular snapshot.

### The 4 Workspace Tabs
| Tab | What You Can Do Here |
| :--- | :--- |
| **1. `3D Structure`** *(Default)* | Rotate, zoom, and inspect the interactive `3Dmol.js` complex. In **PoC mode**, inspect the green ligand (`AQ4` / Erlotinib), orange gatekeeper (`Met790`), and red steric clash (`1.60 Å`) alongside top-line KPI cards. In **Live Target mode**, toggle **`Color: pLDDT \| AlphaMissense`** to map AlphaFold structural confidence vs. evolutionary pathogenicity directly onto the 3D protein. |
| **2. `Biophysics & AlphaMissense`** | Inspect the full deterministic audit: 4-state binding pocket metrics, local-vs-global pLDDT/ipTM QC alert, 5 Å neighbor crowding table, physicochemical deltas (BLOSUM62, charge, hydrophobicity, volume), live **AlphaMissense** classification badge, and the **19-amino-acid mutational sensitivity strip**. |
| **3. `Recruiting Trials`** | Browse live recruiting trials from **ClinicalTrials.gov** (badge shows active count) with trial phase tags and clickable `NCT` links opening directly in a new tab. |
| **4. `MTB Clinical Brief`** | Select **`Clinical Oncologist`** or **`Structural Biologist`**, click **`Generate Clinical Brief`**, and review 3 structured cards (*01. Resistance Mechanism & Structural Interpretation*, *02. Next-Generation / Alternative Inhibitor Options*, *03. MTB Actionability & Trial Alignment Notes*) backed by clickable Google Search citations. |

---

## Validated Proof-of-Concept Benchmark (`EGFR T790M + Erlotinib`)

All 4-state structural metrics are pre-computed deterministically from AlphaFold 3 `.cif` outputs via Biopython (`poc_metrics.json`) and locked before Gemini synthesis:

| Structural Metric | Wild-Type + Erlotinib (`WT+AQ4`) | Mutant + Erlotinib (`T790M+AQ4`) | Delta / Interpretation |
| :--- | :---: | :---: | :--- |
| **Min Heavy-Atom Distance** | `3.44 Å` | `1.60 Å` | **`-1.84 Å` — Severe Steric Clash (`< 2.20 Å`)** |
| **Buried Pocket SASA** | `295.61 Å²` | `239.52 Å²` | **`-56.09 Å²` (`-19.0%`) pocket occlusion** |
| **Pocket Volume** | `178.5 Å³` (`6.0` waters) | `163.3 Å³` (`5.4` waters) | **`-15.2 Å³` pocket constriction** |
| **Residue 790 pLDDT vs. Global ipTM** | `98.23` (`ipTM 0.96`) | `90.03` (`ipTM 0.96`) | **`-8.20` local drop masked by global `ipTM`** |
| **Newly Crowded 5 Å Neighbors** | — | `THR 854`, `LEU 844`, `LYS 745` | **Gatekeeper pocket remodeling** |

> **Scientific Takeaway:** *AlphaMissense evaluates evolutionary pathogenicity across the protein; OncoGuard's AlphaFold 3 pocket physics layer determines whether a mutation physically jams a specific cancer drug—exposing localized clashes that global `ipTM` scores can mask.*

---

## Architecture & Tech Stack

OncoGuard separates **deterministic scientific computation**, **keyless public bioinformatics APIs**, and **server-side generative AI** into three isolated layers:

```text
┌───────────────────────────────────────────────────────────────────────────┐
│  FRONTEND (React + TypeScript + Vite + 3Dmol.js)                          │
│  • 4-Tab Workbench, 3D WebGL Viewer, Cached PNG Snapshot, HTML/PDF Export │
│  • Zero API keys bundled (vite.config.ts injects no secrets)              │
└──────────────────────────┬────────────────────────────┬───────────────────┘
                           │ Keyless Public APIs        │ JSON over HTTPS
                           ▼                            ▼
┌─────────────────────────────────────────┐  ┌──────────────────────────────┐
│  PUBLIC BIOINFORMATICS DATA (Client)    │  │  NODE.JS PROXY (server.ts)   │
│  • AlphaFold 3 .cif + Biopython JSON    │  │  • process.env.GEMINI_API_KEY│
│  • EMBL-EBI AlphaFold DB (AF2 PDB/CIF)  │  │  • Per-IP Rate Limiter       │
│  • AlphaMissense CSV (amAnnotationsUrl) │  │  • Schema & Size Validation  │
│  • ClinicalTrials.gov v2 API            │  │  • Security Headers          │
└─────────────────────────────────────────┘  └──────────────┬───────────────┘
                                                            │ @google/genai
                                                            ▼
                                             ┌──────────────────────────────┐
                                             │  GEMINI API (Server-Side)    │
                                             │  • gemini-3.5-flash-lite     │
                                             │  • Interactions API          │
                                             │  • Google Search Grounding   │
                                             └──────────────────────────────┘
```

---

## Security, Privacy & AI Safety Guardrails

1. **Zero Client-Side Secret Exposure:** `process.env.GEMINI_API_KEY` and `@google/genai` execute strictly inside `server.ts`. No API keys are hardcoded, committed to Git, or bundled into browser JavaScript.
2. **Per-IP Rate Limiting & Request Validation:** Server-side Gemini endpoints enforce per-IP rate limits (15 req/min), strict JSON payload size caps (50 KB), field schema sanitization, and separation of user data from system prompts to mitigate abuse and prompt injection.
3. **Zero-Hallucination Deterministic Grounding:** Gemini never computes atomic distances, SASA, pocket volume, BLOSUM62, or AlphaMissense scores—verified biophysical outputs are locked prior to synthesis and paired with live Google Search Grounding.
4. **Automated Structural QC Guardrails:** Flags low-confidence AlphaFold regions (`pLDDT < 70` / `< 50`) and highlights local-vs-global `ipTM` divergence directly in the UI and exported reports.
5. **Privacy-by-Design (Zero PHI Persistence):** Stateless architecture operating strictly on de-identified gene, UniProt, variant, and drug strings—no patient names, dates of birth, or MRNs are stored or logged.
6. **HTTP Hardening & XSS-Safe Reporting:** Enforces `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy` headers, validates `https://` citation URLs (`rel="noopener noreferrer"`), and HTML-escapes all interpolated values in exported MTB reports.

---

## Local Development & Deployment

### Prerequisites
* Node.js 18+
* A Gemini API key from [Google AI Studio](https://aistudio.google.com/)

### Run Locally
```bash
# 1. Clone the repository
git clone [https://github.com/PranjalKulkarni23/OncoGuard-Gemini-Sprint.git](https://github.com/PranjalKulkarni23/OncoGuard-Gemini-Sprint.git)
cd OncoGuard-Gemini-Sprint

# 2. Install dependencies
npm install

# 3. Configure environment variables (never commit .env)
cp .env.example .env
# Add your key to .env:
# GEMINI_API_KEY=your_api_key_here

# 4. Start the development server
npm run dev
```

### Deploy to Cloud Run (from Google AI Studio)
1. Store `GEMINI_API_KEY` inside **Settings → Secrets** (never in source code or tracked `.env` files).
2. Click **Publish** in Google AI Studio Build Mode, select your Google Cloud project, and deploy to Cloud Run.
3. Verify the live HTTPS endpoint in an Incognito browser window.

---

## Data Sources & Attribution

* **AlphaFold 3 & Biopython:** Pre-computed 4-state kinase–inhibitor `.cif` complexes and deterministic structural pocket metrics.
* **AlphaFold Protein Structure Database (EMBL-EBI / Google DeepMind):** Live human protein structures via `alphafold.ebi.ac.uk`.
* **AlphaMissense (Google DeepMind):** Per-variant pathogenicity scores retrieved via AlphaFold DB (`amAnnotationsUrl`, CC-BY-4.0).
* **ClinicalTrials.gov:** Live recruiting oncology study metadata via the public v2 API.
* **Google Gemini (`gemini-3.5-flash-lite`):** Server-side grounded clinical synthesis and 2D NGS entity extraction with Grounding with Google Search.

---

## Disclaimer

OncoGuard is an educational and research decision-support prototype designed to assist structural biologists and Molecular Tumor Boards in visualizing structure–resistance relationships. It is **not** a validated clinical diagnostic tool and must not be used as the sole basis for patient treatment decisions. Always verify therapeutic options against official FDA labels, NCCN/OncoKB guidelines, and certified clinical pathology reports.
