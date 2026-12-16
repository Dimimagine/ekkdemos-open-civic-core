# EKKDEMOS v3.0: Sovereign Dossier-to-Assembly Architecture (2027–2028 Roadmap)

This document specifies the twelve-month engineering roadmap turning the field-tested 2026 EKKDEMOS.AI system into **scenario-agnostic, self-hostable open civic infrastructure** for public institutions and communities.

---

## 1. Architectural Shift: From Scripted Demonstration to Any Real Dossier

In 2026, EKKDEMOS.AI proved under live audience conditions (Stavroupoli 21 Nov 2026; Sykies 26 Nov 2026; nationwide remote session Dec 2026) that pairing a **four-role personal advisor** with a **four-lens Agora (`SpeakIt`)**, **non-censoring decision guards**, and **parametric Three.js evidence scenes** transforms passive spectators into active, informed deliberators.

However, the 2026 system relied on hand-authored theatrical dossiers (`dramaturgy/*.json`). The 2027–2028 architecture removes that bottleneck completely, allowing a public library, university assembly, municipal committee, or cooperative to ingest **any complex real-world dossier** and convene a verified, visually supported deliberation.

---

## 2. Five Architectural Pillars

### 2.1 Pre-Assembly Verification & Chair Co-Design Stage
* **Dossier Ingestion:** Parses heterogeneous institutional documents (budgets, bylaws, environmental impact studies, audit logs) into indexed chunks with verifiable `DossierCitation` pointers (`documentId`, `pageOrSection`, `quote`, `checksumSha256`).
* **Interactive Chair Dialogue:** Before any public meeting opens, the human chair interacts with the draft agenda, reorders items, edits contested framing, marks assumptions requiring community scrutiny, and inspects generated parametric 3D bindings.
* **Deterministic Gate (`validatePreAssemblyGate`):** Live sessions cannot launch until every agenda item and visual scene parameter carries valid source citations and explicit human `chairApproved` sign-off.

### 2.2 Parametric, Auditable 3D Visual Evidence Library
Instead of rendering opaque generative videos during a live civic vote (which risks hallucinating non-existent physical facts), EKKDEMOS v3.0 introduces a **modular Three.js scene library** spanning four reusable civic templates:
1. `spatial_corridor`: Physical accessibility, transit paths, zoning boundaries, and siting constraints (proven in Corridor K-17).
2. `allocation_network`: Resource flows, budget reallocations, registry bottlenecks, and dependency mapping (proven in Citizen Zero).
3. `timeline_sequence`: Chronological cause-and-effect chains across multi-actor logs.
4. `rights_gate`: Institutional rules, escalation pathways, appeal windows, and human-override checkpoints.

Each scene is populated strictly from verified dossier JSON parameters, ensuring every wall, doorway, budget bar, and timestamp on screen maps back to a cited page in the source packet.

### 2.3 Sovereign Open-Weight Models & Community QLoRA Pipeline
Communities should never be forced to rent collective civic judgement from a single distant cloud vendor.
* **Provider Agnosticism & Local Execution:** Extending the multi-provider adapter to run natively over OpenAI-compatible local runtimes (`Ollama`, `vLLM`, `llama.cpp`) using open-weight base models licensed under Apache 2.0 or MIT (evaluating `Qwen 3 / 3.5`, `Gemma 4`, `Mistral / Ministral`, and `DeepSeek V4-Flash` variants across 8B–32B footprints).
* **Institutional QLoRA & Distillation Cycles:** Partner institutions can fine-tune lightweight adapters on *public institutional corpora* (local bylaws, terminology glossaries, public archives, historical blind spots) and evaluate distillation from larger open teacher models into compact local hardware deployments.
* **Ephemeral Citizen Memory Invariant (`validateCommunityAdapterScope`):** Enforces a hard privacy boundary at both code and policy levels. Private citizen questions to the personal equaliser and individual votes **never enter training corpora, adapter updates, or long-term profiles**.

### 2.4 Non-Censoring Agora & Post-Decision Blind-Spot Audit
* **Equalising Private Deliberation:** Every participant has private access to four analytical lenses (`Legal`, `Technical`, `Social`, `Institutional`) plus one-tap **Everyday Example** and **Strongest Counterargument** actions.
* **Four-Lens Agora (`SpeakIt`):** Replaces binary "like" buttons with multi-dimensional epistemic tagging and an **Agora Compass** that exposes missing dimensions in real time.
* **Post-Decision Blind-Spot Audit (`buildBlindSpotAudit`):** Unlike systems that recommend an "AI-optimal verdict", EKKDEMOS conducts an *epistemic mirror* after balloting: surfacing unresolved minority objections, unrepresented Agora lenses, and gaps between the adopted decision and dossier evidence. Only the human assembly decides whether to ratify the outcome, amend it, or convene a second session.

### 2.5 Low-Tech Fallbacks & Accessibility First
Democracy fails if participation requires a modern smartphone or fluent technocratic jargon. Every deployment ships with printable dossier summaries, QR-free room check-in, simplified reading modes, and structured paper-ballot / voice-relay parity so non-digital members remain full participants.

---

## 3. Quarterly Roadmap (June 2027 – May 2028)

| Quarter | Focus | Concrete Deliverables & Verification |
| :--- | :--- | :--- |
| **Q1 (Jun–Aug 2027)** | Open Civic Core & Pre-Assembly Engine | Decouple 2026 theatrical hardcoding; publish `ekkdemos-open-civic-core` v0.5 (`Apache-2.0`) with dossier ingestion, citation verification gate, chair agenda co-design, standalone `SpeakIt`, and local OpenAI-compatible (`Ollama`/`vLLM`) open-weight execution. |
| **Q2 (Sep–Nov 2027)** | Parametric 3D Library & Institutional QLoRA Prototype | Ship the 4 open parametric Three.js visual evidence templates (`spatial_corridor`, `allocation_network`, `timeline_sequence`, `rights_gate`), Post-Decision Blind-Spot Audit, and a reproducible QLoRA institutional adapter pipeline enforcing Ephemeral Citizen Memory. Present architecture at MozFest 2027. |
| **Q3 (Dec 2027–Feb 2028)** | Co-Design & Real-World Institutional Pilots | Conduct paid accessibility co-design and run **three real, unscripted institutional pilots** (public library, university community, and civic cooperative/committee), exercising low-tech paper/assisted parity alongside digital assemblies. |
| **Q4 (Mar–May 2028)** | Self-Hosted v1.0 & Independent Replications | Publish self-hosted v1.0 release (Docker/systemd + documentation), open evaluation dataset and honest failure report (tracking hallucinations caught, minority objections preserved, and non-digital participation barriers), plus 1–2 independent runs hosted without the author facilitating. |
