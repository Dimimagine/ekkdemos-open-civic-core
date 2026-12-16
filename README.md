# EKKDEMOS Open Civic Core

**Sovereign, scenario-agnostic open-source infrastructure for civic deliberation, epistemic equalisation, and verifiable visual evidence.**

[![License: Apache-2.0](https://img.shields.io/badge/License-Apache_2.0-d2bd8e.svg)](LICENSE)
[![Node.js >= 22.13](https://img.shields.io/badge/Node.js-%3E%3D22.13-6ed3c0.svg)](package.json)
[![Live Showcase](https://img.shields.io/badge/Live_Showcase-GitHub_Pages-4ade80.svg)](https://dimimagine.github.io/ekkdemos-open-civic-core/)

> **Live Visual Showcase & Interactive WebGL 2 Demo:** [https://dimimagine.github.io/ekkdemos-open-civic-core/](https://dimimagine.github.io/ekkdemos-open-civic-core/)  
> **Extended Theoretical Abstract (Cumulus Athens 2026):** [docs/THEORETICAL_FRAMEWORK.md](docs/THEORETICAL_FRAMEWORK.md)  
> **2027–2028 Architecture Roadmap:** [docs/ARCHITECTURE_V3_ROADMAP.md](docs/ARCHITECTURE_V3_ROADMAP.md)

---

## Visual Previews (2026 Production Foundation)

| Procedural 3D Corridor Evidence (WebGL 2) | Physical Failure Simulation (Three.js + Shaders) |
| :---: | :---: |
| ![Corridor K-17 Preview](docs/media/k17-preview.jpg) | ![Corridor K-17 Impact](docs/media/k17-impact.jpg) |
| *Procedural 3D scene rendering multi-actor transit clearances and control cabins.* | *Verifiable spatial sequence constructed for non-specialist public scrutiny.* |

| Citizen Zero Procedural Registry Stages | Sculptural Assembly Moderators (Blender Cycles / GLB) |
| :---: | :---: |
| ![Citizen Zero Registry V3](docs/media/citizen-zero-v3.jpg) | ![EKKDEMOS Avatar Triptych](docs/media/ekkdemos-avatars-triptych.jpg) |
| *Visualising identity lockouts and administrative friction in real time.* | *Three sculptural forms tested for mediated civic assembly moderation.* |

---

## What Exists Today vs. What We Are Building Next

### 1. Field-Tested Foundation (Deployed 2026)

Before opening this repository, the underlying **EKKDEMOS.AI** architecture was built, stress-tested, and run with live audiences in Thessaloniki, Greece, under an Institutional Ethics Committee (IRB) protocol at the Aristotle University of Thessaloniki:

* **Live Municipal Assemblies (November 2026):** Completed two in-person participatory assemblies with real-time smartphone deliberation and live voting:
  * *21 November 2026 (Stavroupoli Cultural Centre, Open Rehearsal):* 31 active ballots cast in Case 1 (`30–1` admission), `27` in Case 2 (`15–12`), `28` in Case 3 (`16–12`).
  * *26 November 2026 (Sykies Municipal Theatre, Premiere):* `150` online pre-bookings; `47` active ballot voters in Case 1 (`43–4`), `40` in Case 2 (`35–5`), and `43` in Case 3 (`26–17`).
* **Nationwide Remote Architecture (December 2026):** Extended to a European VPS deployment (`Node.js 22`, `Fastify`, `Socket.IO`, `SQLite WAL`, `Cloudflare WHEP/LL-HLS`) with the four-lens **SpeakIt Agora**, non-censoring **Decision Guard**, four-role private advisor, and procedural **Three.js** scenes. Verified under synthetic load at `300` concurrent users (`25/25` behind shared CGNAT) and a `200`-post SpeakIt flood during active balloting (`p95` vote latency `210.1 ms`, `0` failed votes).

### 2. The 2027–2028 Open Civic Evolution (`Dossier-to-Assembly`)

This repository initiates the open-source, scenario-agnostic transformation of EKKDEMOS from a scripted theatrical demonstrator into a **sovereign civic infrastructure** usable by public libraries, university senates, municipal consultation committees, and worker cooperatives on *any* real institutional dossier (legal, administrative, budgetary, or environmental):

```mermaid
flowchart LR
    D["Institutional Dossier (PDFs, Statutes, Budgets)"] --> PA["Pre-Assembly Verification Stage"]
    PA -->|"Source Citations + Parametric 3D Bindings"| CHAIR{"Human Chair Sign-Off Gate"}
    CHAIR -->|"Approved Agenda"| LIVE["Live Civic Assembly"]
    LIVE --> EQ["Personal 4-Role Equaliser (Private Ephemeral Session)"]
    LIVE --> AG["SpeakIt: Four-Lens Public Agora"]
    LIVE --> VIS["Deterministic Parametric 3D Evidence (Three.js)"]
    EQ & AG & VIS --> VOTE["Assembly Ballot (Including Explicit Abstention)"]
    VOTE --> AUDIT["Post-Decision Blind-Spot & Minority Audit (Advisory Only)"]
    AUDIT -->|"Human Ratification or Follow-Up Session"| RECORD["Public Assembly Record"]
    RECORD -.->|"Public Statutes & Procedural Templates Only (Zero Citizen Q&A/Ballots)"| LORA["Community Open-Weight QLoRA Pipeline"]
```

Five core engineering invariants guide the architecture:

1. **Pre-Assembly Verification Stage:** The system drafts an agenda and parametric Three.js visual bindings from an institutional dossier, attaching explicit document/page citations (`validatePreAssemblyGate`). Nothing enters the live room without human chair verification and ratification.
2. **Parametric, Auditable 3D Visuals:** Instead of opaque generative video prone to hallucinations, an open library of Three.js spatial, timeline, allocation, and rights-gate scenes renders strictly from verified JSON dossier parameters.
3. **Non-Censoring Minority Preservation:** Automated triage (`deliberation-guard`) filters only abuse, PII, and prompt injections. Policy disagreement is strictly protected by an explicit `ALIGNMENT_BOUNDARY`, and minority objections (`<20%` cluster frequency or explicit dissent markers) are actively elevated to the floor.
4. **Post-Decision Blind-Spot Audit (Never an "AI-Optimal" Vote):** After balloting, `buildBlindSpotAudit` highlights unresolved minority objections, missing Agora lenses, and uncited decisions, leaving final ratification exclusively to the human assembly.
5. **Sovereign Open-Weight Models & Ephemeral Citizen Memory:** Designed for local or self-hosted open-weight inference (`Qwen 3/3.5`, `Gemma 4`, `Mistral`, `DeepSeek` via OpenAI-compatible `Ollama`/`vLLM` endpoints) with an institutional QLoRA pipeline whose scope validator (`validateCommunityAdapterScope`) cryptographically and structurally forbids training on private citizen Q&A or individual ballots.

---

## Repository Packages

| Package | Purpose | Key Primitives |
| :--- | :--- | :--- |
| [`packages/deliberation-guard/`](packages/deliberation-guard/) | Technical safety filtering, non-censoring triage, minority-objection detection, and local open-weight model routing | `classifySubmission`, `createDecisionEngine`, `ALIGNMENT_BOUNDARY` |
| [`packages/epistemic-equalizer/`](packages/epistemic-equalizer/) | 4-role private advisory prompts, Pre-Assembly citation gate, Post-Decision Blind-Spot Audit, and Ephemeral Citizen Memory guard | `withRolePolicy`, `buildCounterargumentPrompt`, `validatePreAssemblyGate`, `buildBlindSpotAudit`, `validateCommunityAdapterScope` |
| [`packages/speakit-agora/`](packages/speakit-agora/) | Standalone Four-Lens public forum (`SQLite WAL` store on built-in `node:sqlite`, service orchestration, Agora Compass, and React UI) | `SpeakItStore`, `SpeakItAgoraService`, `SpeakItForum`, `SPEAKIT_LENSES` |

---

## Quick Start (Zero External Runtime Dependencies)

The core TypeScript modules and test suite run directly on **Node.js >= 22.13** using Node's built-in `node:sqlite` and `node:test` runner:

```bash
# 1. Inspect the repository locally
git clone https://github.com/Dimimagine/ekkdemos-open-civic-core.git
cd ekkdemos-open-civic-core

# 2. If running with local devDependencies (tsx + typescript + react types):
npm install
npm run typecheck
npm test
```

Interactive 3D demos (`docs/demos/k17-corridor.html`) are self-contained WebGL 2 single-file bundles: open `docs/index.html` over any static local HTTP server or visit the GitHub Pages showcase directly.

---

## Provenance, Licensing & Institutional Boundaries

* **Open-Source Core (`Apache-2.0`):** All code, documentation, and parametric demo assets in this repository are authored by **Dimitrios Chatzitheodosiou** and released under the Apache License, Version 2.0 (see `LICENSE` and `NOTICE`) as foundational open civic infrastructure.
* **Relationship to 2026 Cultural Production:** The 2026 theatrical staging *EKKDEMOS.AI: The Citizens Assembly in the Age of AI* was produced in Thessaloniki by the non-profit cultural association **Deuskouros Pheonix** with support from the Greek Ministry of Culture (*Digital Culture 2026*) and scientific/ethical approval from the Aristotle University of Thessaloniki. Specific 2026 dramatic scripts, cast recordings, and private production secrets are intentionally kept out of this public repository.
