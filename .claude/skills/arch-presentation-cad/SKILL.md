---
name: arch-presentation-cad
description: Architectural presentation, CAD floor-plan graphic standards, hospital zoning/circulation literacy, SketchUp-to-WebGL (.glb) modeling discipline, and ArchViz (Google Flow) curation skill for architecture thesis presentations. Use when designing architectural CAD overlays, SVG polygon room highlights, zoning legends, architectural diagrams, section/elevation curation, SketchUp export preparation, or critiquing architectural presentation quality.
---

# Architectural Presentation, CAD & ArchViz Skill

## 1. Architectural Drawing & CAD Plate Presentation Standards
When presenting real CAD floor plans (`denah_*.png`) on the web, treat every plan as an **architectural exhibition plate** (like ArchDaily, Divisare, or monograph drawings), not a screenshot pasted inside a card:
- **Preserve linework hierarchy:** Never obscure structural grid bubbles (`A–I`, `1–10`), dimension strings (`8000`, `64000`, `62000`), north arrow, graphic scale bar, or room text with opaque stickers or heavy color fills.
- **Idle vs. Hover restraint:**
  - *Default/Idle state:* Keep section overlays whisper-quiet (subtle 6–12% tint or hairline dashed contour, crisp small numeric markers `01`, `02`, `03`...) so the real architectural CAD plan breathes and reads immediately.
  - *Hover/Active state:* Elevate only the active installation zone with crisp contour highlight (prefer **SVG `<polygon>`** matching actual L-shaped/irregular room walls over crude rectangles whenever possible), subtle dimming of non-selected zones, and a clean floating architectural callout.
- **Color Coding by Hospital Architectural Zoning (Muted Exhibition Palette):**
  - *Gawat Darurat / Kritis / Bedah (UGD, OK, ICU):* Muted architectural terracotta / crimson (`#9e2a2b`, `#b83232`)
  - *Rawat Jalan / Diagnostik / Lab:* Deep hospital teal / slate blue (`#2e7d8c`, `#3f729b`)
  - *Rawat Inap / Maternal-Perinatal:* Warm sand / ochre / rose-clay (`#d49a6a`, `#c97b84`)
  - *Akademik / Pendidikan / Spine / Auditorium:* Architectural gold (`#d9a441`, `#e8c47c`)
  - *Ruang Hijau / Healing Garden / Courtyard:* Sage botanical green (`#5b8c5a`)
  - *Servis / MEP / CSSD / Utilitas / Parkir:* Cool architectural slate (`#4e6775`, `#6b7f8c`)
- **White Paper vs. Dark Blueprint Mode:**
  - *White CAD Paper:* Warm crisp white sheet (`#fcfcfa`) framed with hairline architectural border, subtle drop shadow, north arrow & graphic scale visible.
  - *Dark Blueprint Mode:* High-contrast crisp inverted linework on deep cyanotype/navy (`#081522`) without muddy gray halos.

## 2. Hospital Architecture & Cross-Programming Literacy
When critiquing layouts, writing captions, or explaining spaces to architecture thesis examiners (*dosen penguji*), always verify architectural logic:
- **Clean vs. Dirty & Sterility Gradients:** Non-sterile → Semi-sterile → Sterile → Ultra-sterile (especially in `IBS / OK 1–5`, `CSSD`, `ICU/NICU/PICU`, `Laundry`, and `Nutrition`).
- **Infection Control (PPI):** Negative pressure + anteroom/airlock for Isolation Inpatient (`1F`), Infectious Clinic (`TB/Pulmonary`), and Infectious Emergency (`GF`); positive pressure + laminar airflow for `OK 1–5`.
- **Dual Circulation & Academic Integration:** Always articulate how patients, emergency ambulances, visitors, service logistics, and medical students/coas/residents are separated horizontally and vertically—and where they intentionally intersect (*Cross-Programming* points: teaching corridors, `Medical Digital Library`, `Coas Room`, `Sky Garden`, `Auditorium`, `Connecting Bridge to FK`).
- **Structural & Spatial Continuity:** Reference real architectural dimensions (`8,0 m` structural grid, `6,20 m` GF height, `4,20 m` typical floor height, `FFL -7,40 m` to `+36,40 m`, seismic dilation / *Connecting Bridge* over University Access Road).

## 3. SketchUp → WebGL (`.glb`) Architectural Asset Discipline
When advising on or integrating the real SketchUp model:
- **Clean Outliner Hierarchy:** Group geometry strictly by selectable floor (`Hospital_B1`, `Hospital_SB`, `Hospital_GF`, `Hospital_L1`–`L7`, `Hospital_RF`, `Parking_SB`, `Parking_GF`, `Parking_L1`–`L4`, `Site_Context`).
- **Origin & Scale:** Model in **meters**, centered near `(0, 0, 0)` with Ground FFL `+0.00/+0.80` aligned cleanly so OrbitControls target and X-Ray Basement work predictably.
- **Optimization:** Purge unused SketchUp components/materials, remove hidden interior furniture from exterior massing shells, convert heavy textures to ≤2K WebP/JPG, and compress geometry via Draco (`gltf-transform optimize`) targeting **< 15 MB** total `.glb` for smooth 60 FPS on a defense laptop.

## 4. ArchViz (Google Flow) Presentation Curation
- Frame interior renders at consistent **16:9 or 16:10** architectural photography ratios (two-point perspective / vertical lines straight, human eye level ~1.5–1.6m).
- Pair every installation render with its **cropped 2D CAD section plan** so examiners immediately connect *where* the rendered view sits inside the floor plan without losing spatial orientation.
- Keep captions concise, technical, and free of marketing fluff.
