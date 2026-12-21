---
name: sandjojo-arch-presenter
description: Domain & technical skill for developing and refining the interactive 3D-to-2D Architecture Thesis Presentation Website for RS Pendidikan Utama Terintegrasi Sandjojo Soegijapranata (Putri Pramesti Ferari / 61200528, UKDW). Use when editing floor/installation data, tuning 2D CAD section highlight boxes, integrating SketchUp .glb models, adding Google Flow renders, polishing editorial UI/UX, or writing architectural thesis copy.
---

# RS Pendidikan Sandjojo — Interactive Architecture Presentation Skill

## 1. Project Identity & Design Direction
- **Thesis Title:** Perancangan Rumah Sakit Pendidikan Utama Terintegrasi Sandjojo Soegijapranata dengan Pendekatan *Integrated Academic – Medical Design* dan *Cross-Programming*
- **Author:** Putri Pramesti Ferari (NIM `61200528`, Arsitektur UKDW) · **Advisor:** Dr.-Ing. Gregorius Sri Wuryanto P. U., S.T., M.Arch.
- **Visual Direction (Arbo-Inspired Luxury Architectural Monograph):**
  - **Hero (Dark Twilight):** Deep navy sky (`#07131e` → `#19385a`), warm architectural gold (`#e8c47c`), glassmorphic pill navbar, crisp glowing floor outlines, floating right info card.
  - **Editorial Sections (Warm Architectural Paper):** Off-white paper (`#f7f6f2`), deep hospital teal (`#16404d` / `#2e7d8c`), refined editorial serif (`Cormorant Garamond` with italic accents) paired with `Plus Jakarta Sans` and `IBM Plex Mono` for elevations, grid dimensions, and technical specs.
  - **Rule:** Never introduce generic SaaS/dashboard aesthetics, neon gradients, or cluttered UI chrome. Keep every screen exhibition-ready for a live 16:9 thesis defense projector.

## 2. Single Source of Truth Architecture
- **All floor & installation data lives in** `src/data/hospitalData.js`:
  - `HOSPITAL_FLOORS` (11 levels, ordered top → bottom): `RF`, `L7`, `L6`, `L5`, `L4`, `L3`, `L2`, `L1`, `GF`, `SB`, `B1`.
  - `PARKING_FLOORS` (6 levels in West Wing, ordered top → bottom): `P4`, `P3`, `P2`, `P1`, `PG`, `PSB`.
- **Each installation entry must keep this schema:**
  ```js
  {
    id: 'gf-ugd',
    num: '04',
    name: 'Instalasi Gawat Darurat (UGD) & PONEK',
    area: '760 m²',
    category: 'Gawat Darurat 24 Jam',
    color: '#b83232',
    hx: 76.3, hy: 56.0,
    section: { x: 67.0, y: 35.0, w: 15.0, h: 41.0 }, // % relative to 2770x1742 CAD PNG
    renderImage: '/renders/render_gf_ugd.jpg',      // or null for Google Flow placeholder
    suggestedFile: 'public/renders/render_gf_ugd.jpg',
    description: '...',
    circulation: '...',
    academicRole: '...',
    specs: ['...', '...', '...'],
  }
  ```

## 3. 3D Model Integration Rules (SketchUp → `.glb`)
- Web model path: `public/models/RS_Sandjojo_Sample.glb` (loaded by `src/scene3D.js`).
- **Required exact node/group names** so raycasting, hover outlines, and X-Ray Basement work automatically:
  - Hospital: `Hospital_B1`, `Hospital_SB`, `Hospital_GF`, `Hospital_L1` .. `Hospital_L7`, `Hospital_RF`
  - Parking (West Wing): `Parking_SB`, `Parking_GF`, `Parking_L1` .. `Parking_L4`
  - Ground/roads: `Site_Context` (automatically fades translucent during X-Ray Basement mode when inspecting `Hospital_B1`, `Hospital_SB`, or `Parking_SB`).
- **Performance budget for defense laptop:** Keep `.glb` under 15 MB (use Draco mesh compression + WebP/JPG textures max 2K via Blender or `gltf-transform`).

## 4. 2D CAD Floor Plan & Section Highlight Rules
- Real cropped CAD floor plans live in `public/denah/denah_<CODE>.png` (`2770×1742 px`).
- `src/floorPlan2D.js` renders:
  1. Interactive `.section-zone` overlays positioned by `inst.section` (`x, y, w, h` in `%`).
  2. Synchronized hover highlighting between the CAD section, golden corner brackets, dimmed sibling zones (`.has-hover`), and the right sidebar list.
  3. `renderSectionFloorPlan()` inside the Instalasi modal, automatically zooming and clamping the CAD plan around `inst.section` alongside the Google Flow render.
- When adjusting a section box, verify that `x + w <= 98`, `y + h <= 98`, and that sibling boxes on the same floor do not block clicks on one another.

## 5. Adding Google Flow Renders
1. Place optimized `.jpg` or `.webp` renders (16:9 or 16:10, ~1600–2000px wide, < 500 KB each) into `public/renders/`.
2. Set `renderImage: '/renders/<filename>'` in `src/data/hospitalData.js`.
3. Never hardcode absolute local Windows paths (`d:\...`); always use `/renders/...` or `/denah/...`.

## 6. Architectural Copywriting Guidelines (Indonesian Academic Hospital)
- Write clear, concise Indonesian suitable for architecture thesis examiners (*dosen penguji*).
- Emphasize the thesis's two pillars whenever describing an installation:
  1. **Integrated Academic – Medical Design:** How clinical service (pasien, perawat, DPJP) coexists safely with medical education (koas, residen, dosen FK, *bedside teaching*, observasi, *Medical Digital Library*, *Auditorium*).
  2. **Cross-Programming & Dual Circulation:** Clear separation of sterile/dirty, infectious/non-infectious, ambulance/public/service/student flows, and shared healing spaces (*Garden Courtyard*, *Roof Garden*, *Sky Garden*).
- Use accurate Indonesian hospital terms: *UGD/IGD, PONEK, IBS (Instalasi Bedah Sentral), Cathlab, ICU/ICCU/PICU/NICU, CSSD, IPAL, RO HD, KRIS, Anteroom, Airlock, Tekanan Negatif/Positif, Pneumatic Tube*.

## 7. Anti-Slop Guardrails (Visual, Copywriting & Engineering)
Treat this site like a curated **international architecture exhibition monograph**—never like a generic AI-generated template. Strictly avoid the following slop patterns:

### A. Visual & UI Anti-Slop
- **Banned AI clichés:** No purple/cyan neon gradients, no glowing rainbow SaaS cards, no generic stock icons/emojis (`🏥`, `🚀`, `✨`, `🔥`) in architectural headings or buttons, no cluttered floating badges covering the 3D building or CAD linework.
- **Disciplined palette:** Stay strictly within the curated palette (`#07131e` twilight navy, `#e8c47c` architectural gold, `#f7f6f2` warm paper, `#16404d` hospital teal, and muted functional zone colors). Never introduce random saturated Tailwind colors.
- **Typography restraint:** Keep display headings in `Cormorant Garamond` (with restrained *italic* emphasis), body in `Plus Jakarta Sans`, and technical elevations/metrics in `IBM Plex Mono`. Never mix extra Google Fonts.
- **Respect the architecture:** The 3D building and the real CAD floor plans are the hero. Never bury them under oversized shadows, thick neon borders, or unnecessary modal steps. Every hover/click animation must feel architectural—crisp, measured (`0.2s–0.35s`), never bouncy or cartoonish.

### B. Architectural Copywriting Anti-Slop
- **Banned hollow buzzwords:** Avoid empty filler phrases such as *"revolusioner"*, *"sinergi holistik tak tertandingi"*, *"futuristik"*, *"menghadirkan pengalaman luar biasa"*, *"terdepan di kelasnya"*, or *"memadukan estetika dan fungsi secara sempurna"*.
- **Anchor every sentence to real spatial evidence:** Cite actual facts from `61200528_GAMBAR KERJA.pdf`—e.g. floor-to-floor height `6,20 m` at GF, structural grid `8,0 × 8,0 m`, exact FFL elevations (`-7,40 m` to `+36,40 m`), exact capacities (`OK 1–5 + Cathlab`, `ICU 8 TT`, `PICU 4 TT`, `NICU 4 TT`, `92 TT Standard Inpatient 6F`), and explicit circulation paths (ambulance East, public North, student South/FK Bridge, service SB/B1).
- **Examiner-ready tone:** Write concise, defensible architectural reasoning (max 2–3 tight sentences per description block) that Putri can read or paraphrase naturally during her thesis defense.

### C. Code & Asset Anti-Slop
- **No unnecessary rewrites or bloat:** Keep the stack lean (Vite + ES Modules + Three.js + modular CSS). Do not migrate frameworks or add heavy UI libraries unless explicitly requested.
- **No unverified placeholder claims:** Never mark a placeholder render as final; always preserve exact `suggestedFile` paths for Google Flow renders.
- **No sloppy bounding boxes:** Never guess arbitrary overlapping `section` rectangles—verify alignment against the `2770×1742` CAD sheet so every hover highlight snaps cleanly onto real walls/rooms.

## 8. Verification Checklist Before Finishing Any Edit
1. Run `npm run build` in `d:\Lavy\Putri\latihan-presentasi-rs` and ensure zero errors.
2. Verify in browser (`http://localhost:5173`) at `1440×900` (16:9 presentation viewport):
   - 3D landing loads cleanly with zero console/WebGL errors.
   - Hovering floors highlights the exact 3D mesh and shows the floating card.
   - Hovering any Instalasi section on the 2D CAD plan highlights the zone + sidebar row smoothly.
   - Opening the Instalasi modal displays **Denah Section + Render + Penjelasan** cleanly without overlapping the `✕` close button or clipping off-screen.
