## Live Deployment & Demo

- **Live App (Google Cloud Run):** [Launch OncoGuard](https://oncoguard-371455905287.us-central1.run.app)
- **Demo Video (Google Drive):** [Watch OncoGuard Demo Video (MP4)](https://drive.google.com/file/d/1tAnP-r0k0YX172xbiTlu7XdSa5VCNWaj/view?usp=drive_link)
- **Active Model Configuration:** `gemini-3.5-flash-lite` with an optional `GEMINI_MODEL` environment override for zero-rebuild switching
- **Safety Notice:** Research and decision-support only—not a medical device, not a diagnosis, and outputs must be independently verified against primary NCCN/OncoKB guidelines and FDA labeling.
-
- # OncoGuard

**Zero-GPU 3D Structural Interpretation & Molecular Tumor Board (MTB) Workbench Downstream of 2D NGS Reports**

> **Live Demo:** `[Paste your Cloud Run / .ai.studio URL after publishing]`  
> **Scope Notice:** Research and Molecular Tumor Board (MTB) decision-support prototype only — not a validated clinical diagnostic or prescribing device.

---

## Overview

Clinical Next-Generation Sequencing (NGS) panels report somatic mutations as flat 2D text strings (e.g., `EGFR p.T790M`), leaving Molecular Tumor Boards to manually investigate *why* a targeted therapy failed, how disruptive a variant is in 3D, and which next-generation inhibitors or recruiting trials match the patient's molecular profile.

**OncoGuard** turns 2D genomic findings into an interactive 3D structural audit directly in the browser with **zero local GPUs**. It combines deterministic **AlphaFold 3 + Biopython** pocket physics, live **EMBL-EBI AlphaFold DB**, **Google DeepMind AlphaMissense**, **UniProt**, and **ClinicalTrials.gov** lookups with **Google Search–grounded Gemini synthesis**—locking every biophysical measurement deterministically before any LLM generates clinical commentary.

---

## Core Capabilities

* **Unified Smart Target Search & Google-Style Autocomplete:** Enter any human gene, UniProt ID, mutation, and therapy in a single query bar with instant keyboard-navigable suggestions across 20+ high-priority oncology targets, live **UniProt REST API** search across the reviewed human proteome, and contextual mutation/drug suggestions.
* **Automatic Dual-Tier Structural Routing:**
  * **`AF3 Drug-Bound Complex`:** Automatically activates when querying validated pre-computed AlphaFold 3 ligand-bound complexes (`EGFR T790M + Erlotinib`, `ABL1 T315I`), exposing 4-state steric clash geometry, buried pocket SASA loss, pocket constriction, and a 1-click **`WT + Drug | Mutant + Drug`** 3D toggle.
  * **`Live AF2 + AlphaMissense`:** Automatically activates for any other human protein, streaming live 3D coordinates and `pLDDT` from **AlphaFold DB**, evolutionary pathogenicity from **AlphaMissense**, deterministic browser-side 5 Å neighborhood & BLOSUM62/physicochemical math, and live trials.
* **Built-In Structure Library & Local Session History:** Browse ready-to-run AF3 complexes and curated oncology targets (`BRAF V600E`, `ALK G1202R`, `KRAS G12C`, `TP53 R175H`, `PIK3CA H1047R`) in the **`Library`** drawer, and revisit up to 20 past de-identified analyses with one click via the **`History`** drawer (stored strictly in browser `localStorage`).
* **2D NGS Report → 3D Auto-Triage (`Import 2D NGS`):** Paste de-identified clinical sequencing text (or pick one of two built-in NSCLC/Melanoma sample reports) to extract `gene`, `UniProt ID`, `mutation`, `failing drug`, and `cancer type` server-side and immediately launch the full 3D audit.
* **Publication-Grade Visualizations & AlphaMissense 3D Mapping:**
  * Interactive `3Dmol.js` WebGL viewer with **`Color: pLDDT | AlphaMissense`** switching.
  * Responsive pure-SVG **WT vs. Mutant Comparison Chart** with a `2.20 Å` steric clash threshold line.
  * Responsive pure-SVG **±15 Residue Local Sequence Context Profile** plotting AlphaMissense pathogenicity and structural confidence flanking the active mutation site.
  * **19-Amino-Acid Mutational Sensitivity Strip** showing pathogenicity across every possible substitution at the mutated position.
* **Live Recruiting Trials (`ClinicalTrials.gov`):** Fetches actively `RECRUITING` oncology studies matching the active gene/variant with phase badges and direct `NCT` links.
* **Grounded MTB Clinical Brief (`Gemini + Google Search`):** Synthesizes locked biophysical metrics and live trial IDs into a structured 3-column brief with clickable web citations and an audience toggle (**`Clinical Oncologist`** vs. **`Structural Biologist`**).
* **Built-In `? Guide` Tab & One-Click Report Export:** Includes an interactive onboarding guide and metric glossary directly in the app, plus **`Export Brief`** to print or download a self-contained `OncoGuard_MTB_Brief.html` packet embedding the cached 3D PNG snapshot.

---

## How to Navigate the Workbench

### Top Bar & Target Context Bar
* **Unified Query Bar (`Gene / Protein` + `Mutation` + `Therapy / Drug` + `Analyze`):** Type any gene (e.g., `EGFR`, `BRAF`, `ALK`) or UniProt ID for instant autocomplete and contextual variant/drug suggestions.
* **`Library`:** Opens curated **AF3 Drug-Bound Complexes** and **Live Oncology Targets** for 1-click exploration.
* **`Import 2D NGS`:** Opens the de-identified NGS text parser modal with one-click sample reports.
* **`History`:** Opens a slide-over log of recent runs stored locally in your browser (`localStorage`) for instant reload.
* **`Security` Shield Icon:** Opens the **Security & AI Safety Architecture** modal detailing all 6 active safeguards.
* **`Export Brief`:** Generates a print-ready view and downloadable `OncoGuard_MTB_Brief.html` containing all tabs and the captured 3D molecular snapshot.

### The Guided Workspace Tabs
| Tab | What You Can Do Here |
| :--- | :--- |
| **`01  3D Structure`** *(Default)* | Rotate and inspect the `3Dmol.js` complex. Flip **`WT + Erlotinib` \| `T790M + Erlotinib`** in AF3 mode to inspect the `1.60 Å` steric clash, or toggle **`Color: pLDDT \| AlphaMissense`** in Live mode to map structural confidence vs. evolutionary pathogenicity directly on the 3D fold. |
| **`02  Biophysics & Charts`** | Inspect the **WT vs. Mutant SVG Comparison Chart**, the **±15 Residue Sequence Context Profile**, the **19-AA AlphaMissense Heatmap Strip**, local `pLDDT` vs. global `ipTM` QC alerts, 5 Å neighboring residues, and BLOSUM62/charge/hydrophobicity/volume shifts. |
| **`03  Recruiting Trials`** | Review live recruiting oncology studies from **ClinicalTrials.gov** (badge displays active count) with trial phases and direct external `NCT` registry links. |
| **`04  MTB Clinical Brief`** | Toggle **`Clinical Oncologist`** or **`Structural Biologist`**, click **`Generate Clinical Brief`**, and inspect three grounded cards (*01. Resistance Mechanism & Structural Interpretation*, *02. Next-Generation / Alternative Inhibitor Options*, *03. MTB Actionability & Trial Alignment Notes*) backed by verified Google Search citations. |
| **`? Guide`** *(Right-Aligned)* | Quick-start walkthrough, AF3 vs. Live data mode comparison, and a concise glossary (`Steric Clash`, `pLDDT vs. ipTM`, `AlphaMissense` cutoffs, and AI guardrails) for first-time users. |

---

## Validated AlphaFold 3 Benchmark (`EGFR T790M + Erlotinib`)

All 4-state drug-binding metrics are computed deterministically from AlphaFold 3 `.cif` outputs via Biopython (`poc_metrics.json`) and locked prior to Gemini synthesis:

| Structural Metric | Wild-Type + Erlotinib (`WT+AQ4`) | Mutant + Erlotinib (`T790M+AQ4`) | Delta / Interpretation |
| :--- | :---: | :---: | :--- |
| **Min Heavy-Atom Distance** | `3.44 Å` | `1.60 Å` | **`-1.84 Å` — Severe Steric Clash (`< 2.20 Å`)** |
| **Buried Pocket SASA** | `295.61 Å²` | `239.52 Å²` | **`-56.09 Å²` (`-19.0%`) pocket occlusion** |
| **Pocket Volume** | `178.5 Å³` (`6.0` waters) | `163.3 Å³` (`5.4` waters) | **`-15.2 Å³` pocket constriction** |
| **Residue 790 pLDDT vs. Global ipTM** | `98.23` (`ipTM 0.96`) | `90.03` (`ipTM 0.96`) | **`-8.20` local drop masked by global `ipTM`** |
| **Newly Crowded 5 Å Neighbors** | — | `THR 854`, `LEU 844`, `LYS 745` | **Gatekeeper pocket remodeling** |

> **Scientific Takeaway:** *AlphaMissense evaluates evolutionary pathogenicity across the protein; OncoGuard's pocket physics layer determines whether a mutation physically jams a specific cancer drug—catching localized clashes that global `ipTM` scores can mask.*

---

## Architecture & Data Provenance

```text
┌────────────────────────────────────────────────────────────────────────────┐
│  CLIENT WORKBENCH (React + TypeScript + Vite + 3Dmol.js + Pure SVG)        │
│  • Unified Search, Library, Local History, 4-Step Tabs, ? Guide, Export    │
│  • Deterministic Browser Math: 5 Å 3D Neighbor Geometry & BLOSUM62 Deltas  │
│  • Zero API keys bundled in browser code                                   │
└──────────────────────────┬──────────────────────────────┬──────────────────┘
                           │ Keyless Public APIs          │ JSON over HTTPS
                           ▼                              ▼
┌───────────────────────────────────────────┐  ┌─────────────────────────────┐
│  PUBLIC BIOINFORMATICS & PRE-COMPUTED     │  │  NODE.JS PROXY (server.ts)  │
│  • Pre-computed AF3 .cif + Biopython JSON │  │  • process.env.GEMINI_API_KEY
│  • UniProt REST API (Human Autocomplete)  │  │  • 15 req/min IP Rate Limit │
│  • EMBL-EBI AlphaFold DB (AF2 PDB/CIF)    │  │  • 50 KB Cap & Validation   │
│  • AlphaMissense CSV (amAnnotationsUrl)   │  │  • HTTP Security Headers    │
│  • ClinicalTrials.gov v2 API              │  └──────────────┬──────────────┘
└───────────────────────────────────────────┘                 │ @google/genai
                                                              ▼
                                               ┌─────────────────────────────┐
                                               │  GEMINI API (Server-Side)   │
                                               │  • gemini-3.5-flash-lite    │
                                               │  • Interactions API         │
                                               │  • Google Search Grounding  │
                                               └─────────────────────────────┘
```

---

## Security, Privacy & AI Safety Architecture

1. **Server-Only API Key Proxy:** `GEMINI_API_KEY` and `@google/genai` execute exclusively inside `server.ts`. No secrets are hardcoded, prefixed with `VITE_`, committed to Git, or shipped in browser bundles.
2. **Rate Limiting & Input Validation:** Server endpoints enforce per-IP rate limits (`15 req/min`, HTTP `429`), a `50 KB` JSON payload limit, control-character stripping, and strict separation between user data and system instructions.
3. **Deterministic Grounding (Zero Math Hallucination):** Atomic clash distances, pocket SASA/volume, 5 Å neighbors, BLOSUM62 shifts, and AlphaMissense scores are computed deterministically before Gemini runs, paired with live Google Search Grounding for verifiable citations.
4. **Automated Structural QC Guardrails:** Automatically flags local-vs-global `pLDDT`/`ipTM` divergence, low-confidence AlphaFold spans (`pLDDT < 70` / `< 50`), and `< 2.20 Å` steric clashes.
5. **Privacy-by-Design (Zero PHI Persistence):** Stateless server architecture operating exclusively on de-identified gene, UniProt, mutation, and drug inputs. Session history (`oncoguard_history_v1`) stores only de-identified target metadata locally in the user's browser—never raw clinical text or patient identifiers.
6. **HTTP Hardening & XSS-Safe Export:** Enforces `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`, validates `http(s)://` citation links (`rel="noopener noreferrer"`), and strictly HTML-escapes all values inside exported MTB briefs.

---

## Local Development & Deployment

### Prerequisites
* Node.js 18+
* A Gemini API key from [Google AI Studio](https://aistudio.google.com/)

### Run Locally
```bash
# 1. Clone the repository
git clone [https://github.com/pranjal231202/OncoGuard-Gemini-Sprint.git](https://github.com/pranjal231202/OncoGuard-Gemini-Sprint.git)
cd OncoGuard-Gemini-Sprint

# 2. Install dependencies
npm install

# 3. Configure environment variables (never commit .env)
cp .env.example .env
# Add your key inside .env:
# GEMINI_API_KEY=your_api_key_here

# 4. Start the development server
npm run dev
```

### Deploy to Cloud Run (Google AI Studio)
1. Store `GEMINI_API_KEY` inside **Settings → Secrets** (never in source files or tracked `.env` files).
2. Click **Publish** in Google AI Studio Build Mode, choose your Google Cloud project, optionally select a custom `.ai.studio` URL, and deploy to Cloud Run.
3. Verify the deployed HTTPS link in an Incognito window (test one **Generate Clinical Brief** and one **Import 2D NGS** run).

---

## Data Sources & Attribution

* **AlphaFold 3 & Biopython:** Pre-computed 4-state kinase–inhibitor `.cif` complexes and deterministic structural pocket metrics.
* **AlphaFold Protein Structure Database (EMBL-EBI / Google DeepMind):** Live human protein structures and `pLDDT` scores (`alphafold.ebi.ac.uk`, CC-BY-4.0).
* **AlphaMissense (Google DeepMind):** Per-variant pathogenicity predictions retrieved via AlphaFold DB (`amAnnotationsUrl`).
* **UniProtKB (EMBL-EBI / SIB / PIR):** Live reviewed human proteome search via the public UniProt REST API.
* **ClinicalTrials.gov (NIH / NLM):** Live recruiting oncology trial metadata via the public v2 API.
* **Google Gemini (`gemini-3.5-flash-lite`):** Server-side 2D NGS structured extraction and Google Search–grounded MTB clinical synthesis.

---

## Disclaimer

OncoGuard is an educational and research decision-support prototype designed to assist structural biologists and Molecular Tumor Boards in visualizing mutation–drug relationships. It is **not** a clinical diagnostic device and must not be used as the sole basis for patient care. Always verify clinical decisions against official FDA labels, NCCN/OncoKB guidelines, and certified pathology reports.
