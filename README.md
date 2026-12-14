<div align="center">

# AURENA

### Immersive 3D concert ticketing

**Your Seat. Your Perspective. Your Experience.**

*AFTERLIGHT — Live Experience · AURENA International Arena (fictional)*

React · TypeScript · Three.js · React Three Fiber · GSAP · Zustand · Tailwind CSS

**Designed & Developed by Andreas**

![Arena overview](docs/screenshots/03-overview.png)

</div>

---

## Table of contents

1. [What this is](#what-this-is)
2. [Quick start](#quick-start)
3. [How to use it](#how-to-use-it)
4. [Screenshots](#screenshots)
5. [Design identity](#design-identity)
6. [Tech stack](#tech-stack)
7. [Architecture](#architecture)
8. [The arena (procedural geometry)](#the-arena-procedural-geometry)
9. [Seating engine and data model](#seating-engine-and-data-model)
10. [Seat selection (exact picking)](#seat-selection-exact-picking)
11. [Camera system](#camera-system)
12. [First-person seat preview](#first-person-seat-preview)
13. [Stage and lighting](#stage-and-lighting)
14. [Booking workflow](#booking-workflow)
15. [Digital ticket](#digital-ticket)
16. [Responsive design and accessibility](#responsive-design-and-accessibility)
17. [Performance engineering](#performance-engineering)
18. [Reference analysis](#reference-analysis)
19. [Testing](#testing)
20. [Measured performance](#measured-performance)
21. [Project structure](#project-structure)
22. [Known limitations](#known-limitations)
23. [Asset credits and licensing](#asset-credits-and-licensing)

---

## What this is

AURENA is a portfolio project: a ticketing website that feels like entering a venue instead of filling in a form. A single, persistent real-time WebGL scene contains an original indoor arena with about **7,760 individually addressable seats**. You can orbit the building from above, hover and select sections, fly into one, pick real seats, and then **sit in a seat** to see the stage from that exact position before you book.

Everything is fictional. The event, brand, venue and prices are demonstration data, and every purchase is **simulated**. There is no backend and no payment processing.

The 3D scene is never reloaded. The intro, overview, section view and seat preview are all camera states inside the same canvas, with the UI choreographed on top.

## Quick start

Live demo: **https://andreasale.github.io/aurena-3d-concert-ticketing/**

Requirements: Node.js 20+ and npm.

```bash
git clone https://github.com/AndreasAle/aurena-3d-concert-ticketing.git
cd aurena-3d-concert-ticketing
npm install
npm run dev          # http://127.0.0.1:5173
```

| Script | What it does |
|---|---|
| `npm run dev` | Vite dev server with HMR |
| `npm run build` | Type-check and production build to `dist/` |
| `npm run preview` | Serve the production build on port 4173 |
| `npm run typecheck` | `tsc -b --noEmit` |
| `npm run lint` | ESLint over `src` and `tests` |
| `npm test` | Vitest unit tests |
| `npm run test:e2e` | Playwright browser tests (builds and serves the app itself) |

First-time Playwright users may need `npx playwright install chromium`.

## How to use it

1. **Intro** — a short cinematic fly-in. Press **Explore Arena** (or **Skip intro**).
2. **Overview** — drag to orbit, scroll or pinch to zoom. Hover a block to see its section, category, availability and starting price. Click a block to fly in.
3. **Section view** — individual seats appear with shape cues (see legend below). Click a seat to **jump into its first-person view**. Shift/Ctrl/Cmd + click selects several seats without leaving the section.
4. **Seat preview** — drag or use the arrow keys to look around. Use ◀ ▶ to compare neighbouring free seats, **Reset to stage** to recentre, **Back** to return to the section.
5. **Buy** — **Buy This Seat** or **Add Ticket** places a 5-minute hold, then cart → checkout → simulated payment → digital ticket.

### Controls

| Input | Action |
|---|---|
| Drag | Orbit (overview, section) / look around (seat preview) |
| Scroll / pinch | Zoom within constrained limits |
| Click section | Fly to that section |
| Click seat | Fly into that seat's view |
| Shift/Ctrl/Cmd + click | Multi-select seats |
| `Esc` | Close panel, otherwise go back one level |
| `R` | Reset the view |
| Arrow keys | Look around in seat preview |
| Seat map button | WebGL-free 2D map and accessible seat grid |
| Filters button | Category, max price, available-only, accessible-only |
| Gear button | Graphics preset (Auto / Low / Medium / High), reduced effects |

### Seat legend (not colour-only)

| Mark | Meaning |
|---|---|
| ● | Available |
| ✕ | Sold |
| — | Reserved |
| ○ | Held by someone else |
| ◆ | Selected (gold) |

### Ticket categories

| Category | Price | Where | Colour |
|---|---|---|---|
| VIP Experience | $249 | Front floor blocks V1–V3 | Champagne gold |
| Premium | $149 | Rear floor F1–F3 and central lower bowl 103–108 | Electric violet |
| Regular | $89 | Outer lower bowl 101, 102, 109, 110 | Blue |
| Balcony | $49 | Upper tier 201–212 | Cool silver |

Service fee is 8 %. All prices are fictional.

## Screenshots

| Intro | Section view |
|---|---|
| ![Intro](docs/screenshots/01-intro.png) | ![Section 104](docs/screenshots/04-section-104.png) |

| Seat selection (VIP) | VIP first-person view |
|---|---|
| ![Select VIP](docs/screenshots/05-select-vip.png) | ![Preview VIP](docs/screenshots/06-preview-vip.png) |

| Premium view | Regular view |
|---|---|
| ![Preview premium](docs/screenshots/06-preview-premium.png) | ![Preview regular](docs/screenshots/06-preview-regular.png) |

| Balcony view | Cart |
|---|---|
| ![Preview balcony](docs/screenshots/06-preview-balcony.png) | ![Cart](docs/screenshots/07-cart.png) |

| Checkout validation | Digital ticket |
|---|---|
| ![Checkout](docs/screenshots/08-checkout-errors.png) | ![Ticket](docs/screenshots/09-ticket.png) |

| Mobile intro | Mobile overview | Mobile section |
|---|---|---|
| ![Mobile intro](docs/screenshots/10-mobile-intro.png) | ![Mobile overview](docs/screenshots/11-mobile-overview.png) | ![Mobile section](docs/screenshots/12-mobile-section.png) |

Screenshots were captured with Playwright (headless Chromium, software GL), so the lighting differs slightly from a real GPU.

## Design identity

Original brand and venue; the reference was used only as an interaction benchmark.

| Token | Value |
|---|---|
| Midnight Black | `#07080D` |
| Deep Navy | `#0D1020` |
| Electric Violet | `#8B5CF6` |
| Soft Lavender | `#C4B5FD` |
| Cool Silver | `#DCE2EC` |
| Champagne Gold | `#D4AF76` (reserved for VIP and primary purchase actions) |

Typography is a geometric sans stack (Avenir Next / Century Gothic / Helvetica Neue), with refined uppercase labels, large editorial event type and compact technical data. The interface is intentionally minimal: thin borders, restrained translucent panels, and the 3D arena as the primary focus.

## Tech stack

- **React 19, TypeScript (strict), Vite 8**
- **Three.js, React Three Fiber, @react-three/drei, @react-three/postprocessing** (Bloom, Vignette, ACES tone mapping, N8AO on High)
- **GSAP** for camera transitions
- **Zustand** for application state, with `persist` for demo bookings
- **Tailwind CSS 4** for the interface
- **qrcode** for the demo ticket QR
- **Vitest** (unit) and **Playwright** (browser)
- Custom GLSL only where it earns its place: the stage LED wall, volumetric-looking light beams and animated LED ribbons

No prerecorded video, screenshots, CSS perspective tricks or fake backgrounds are used for the 3D experience.

## Architecture

```
            ┌────────────────────────────── React UI (DOM) ──────────────────────────────┐
            │ Header · Intro · SectionPanel · SeatTray · PreviewPanel · Cart · Checkout   │
            └───────────────▲──────────────────────────────────────────┬─────────────────┘
                            │ subscribe                                │ commands
                      ┌─────┴───────┐                           ┌──────▼───────┐
                      │ Zustand     │◄──────── state ───────────│ Director      │
                      │ store       │                           │ (GSAP + FSM)  │
                      └─────▲───────┘                           └──────┬────────┘
                            │                                          │ camera / controls
   seats, sections ◄── inventory (single source of truth) ──► Scene (R3F canvas, persistent)
```

Separation of concerns:

- **Geometry generation** (`arenaSpec`, `bowl.ts`, `seatingGenerator`) is pure and testable.
- **Seat inventory** is generated once and is the only source of seat identity, price and position.
- **Rendering** reads the inventory; it never invents seats.
- **Camera navigation** is an imperative director behind a pure state machine.
- **Booking state** lives in the store; pricing and validation are pure functions in `engines/booking.ts`.

## The arena (procedural geometry)

Built entirely from procedural geometry in real metres, sharing one coordinate system with seats and cameras (+Y up, stage at −Z facing +Z). Dimensions live in `src/engines/arenaSpec.ts`.

- Elliptical floor, 60 × 92 m, with raked temporary decking under floor seating
- **Lower bowl**: 10 rows, rake 0.40 m per row, with a front barrier and LED rail
- **Concourse** ring with access portals (vomitories) at section boundaries and structural columns
- **Upper tier**: 8 rows, steeper rake, front fascia with LED ribbon
- Stairs and aisles with step lights and sloped handrails; railings along both tiers
- Outer shell with facade piers and vertical light washes, five entrance canopies with signage, plaza ground and light poles
- **Roof rim**: partial canopy ring with chord/diagonal truss and support struts, leaving the centre open for aerial exploration
- Backstage blocks and masking walls behind the stage
- Distant city skyline for atmosphere
- Static geometry is merged into a few meshes with baked vertex colours (concrete, metal, glow, ground)

## Seating engine and data model

`src/engines/seatingGenerator` walks each row along a scaled-ellipse ring (or a straight line on the floor), spacing seats by arc length (0.6 m), insetting aisles, banking seats toward the stage and flagging accessible places. A seeded PRNG (mulberry32) makes the demo inventory identical on every load and in tests.

```ts
interface Seat {
  index: number          // === InstancedMesh instanceId
  id: string             // "104-R07-S12"
  sectionId: string
  tier: 'floor' | 'lower' | 'upper'
  row: number
  number: number
  category: 'VIP' | 'PREMIUM' | 'REGULAR' | 'BALCONY'
  price: number
  baseStatus: 'available' | 'reserved' | 'sold' | 'held'
  position: [x, y, z]    // seat floor, metres
  yaw: number            // faces the stage
  eye: [x, y, z]         // position + 1.15 m
  accessible: boolean
  distanceToStage: number
  offAxisDeg: number
  viewType: string
}
```

Sections: 3 VIP floor blocks, 3 premium floor blocks, 10 lower-bowl sections (101–110), 12 balcony sections (201–212). The 3D model, 2D map, cart, ticket and camera previews all read these records.

## Seat selection (exact picking)

- All seats are **one `InstancedMesh`**; per-instance colour encodes status.
- Pointer events raycast the instanced mesh and read `intersection.instanceId`, which maps straight into the seat array. Screen coordinates are never used to guess a seat.
- Sections use invisible patch meshes that follow the row heights, so hover and click work at any orbit angle.
- Unavailable, filtered-out and already-held seats are rejected with a toast.
- Duplicate selection is prevented in the store (`togglePick`, `addSeatsToCart`).
- A group helper suggests an adjacent free seat in the same row.

## Camera system

A pure state machine (`engines/cameraMachine.ts`) defines the states and legal transitions:

`INTRO → ARENA_OVERVIEW → SECTION_TRANSITION → SECTION_VIEW → SEAT_TRANSITION → SEAT_PREVIEW → RETURN_TO_SECTION → RETURN_TO_OVERVIEW`

The `Director` (`engines/director.ts`):

- animates camera **position** along a Catmull-Rom path, camera **target** and **FOV** with GSAP
- builds paths in `cameraPlanner.ts` and validates them against analytic collision solids (stage, shell, roof rim, tier surfaces); it routes over the rim when a direct line would clip
- disables orbit during transitions and re-enables it with correct limits on arrival
- uses a token so a superseded tween can never finish late; rapid clicks re-target from the current pose
- remembers the section so **Back** from a seat returns to it, and from a section returns to the overview
- collapses to near-instant moves when `prefers-reduced-motion` or the in-app setting is on

Manual orbit is constrained by distance, polar angle, target clamp and a last-good-position collision check.

## First-person seat preview

The camera settles at the seat's `eye` (floor + 1.15 m) facing the stage focus, with FOV 55°. Heading and pitch come from the seat's coordinates, so every seat gets a different view: a front VIP seat is about 8 m from the stage at 1.4 m elevation, a balcony seat about 91 m away at 12.4 m. Look-around is clamped (±77° yaw, limited pitch).

The HUD shows section, row, seat, category, price, distance, view type, eye height and off-axis angle, all computed from the actual 3D position. It is labelled a virtual visualization of a fictional venue; no visibility guarantee is made.

## Stage and lighting

- Modular deck platforms, front barrier and steps
- Curved LED wall with a procedural shader and canvas-drawn AFTERLIGHT text, plus two IMAG side screens
- Box trusses, truss towers, line-array speakers and ground stacks
- 20 moving-head fixtures animated on pan/tilt with additive cone beams (low opacity, no strobe)
- LED edge strips and animated LED ribbons around both tiers, the rim and the facade
- A handful of point lights only; no per-seat lights. Reflections come from drei `Lightformer`s, so no HDR download is needed
- Reduced-effects mode calms the lights and beams

## Booking workflow

1. Select seats and press **Add Ticket** (or **Buy This Seat**). Seats get a **5-minute hold**.
2. The cart shows a hold timer, per-seat price, quantity, 8 % service fee and total.
3. Checkout validates name, email, phone and a 4-digit demo code, with inline errors.
4. A simulated payment resolves after about 1.4 s and creates an order with a demo reference (`AUR-DEMO-XXXXXXXX`).
5. Purchased seats become sold for this browser.

Expired holds are swept every second and the user is notified. State persists in `localStorage`. **That gives no multi-user guarantee**: two browsers can hold the same seat. This is a front-end demo and is disclosed in the UI.

## Digital ticket

The pass is drawn on a canvas (AURENA branding, event, date, venue, category, section, row, seat, price, total, booking reference, QR). The QR encodes only the fictional reference and seat id. It carries a clear **demonstration, no admission validity** marking and downloads as a PNG. Orders with several seats get one pass per seat.

## Responsive design and accessibility

- Layouts verified at 1440 × 900 and 390 × 844; panels become bottom sheets on small screens, with safe-area padding and large touch targets
- Touch orbit and pinch zoom through OrbitControls; tap selects
- A **2D seat map with a keyboard-operable seat grid** (one labelled button per seat, e.g. "Row 4, seat 12, available, $89") allows full booking without WebGL pointer precision
- A section dropdown and compact plan map provide non-pointer navigation
- Availability is conveyed by shape and text as well as colour
- Dialogs trap `Esc`, controls have visible focus rings and labels
- `prefers-reduced-motion` is honoured, plus a manual reduced-effects toggle
- If WebGL is unavailable, the page offers the 2D seat map instead

## Performance engineering

- One `InstancedMesh` for 7,760 seats; static architecture merged into a few draw calls
- Shared geometries and materials; seat geometry detail scales with the quality preset
- Quality presets:

| | Low | Medium | High |
|---|---|---|---|
| Pixel ratio cap | 1 | 1.5 | 2 |
| Post-processing | none (native ACES) | Bloom + vignette | Bloom + vignette + N8AO |
| MSAA | canvas default | 2× | 4× |
| Seat geometry | 2 boxes | 4 boxes | 8 boxes |
| Light beams | off | on | on |
| Environment map | 64 | 128 | 256 |

- Auto detection (software renderer, touch/small screens and low core count start on Low; other desktops on Medium) and `PerformanceMonitor` step-down
- Raycasts run on `requestAnimationFrame`, and only against the relevant targets
- Hover updates touch a single instance colour; marker meshes only cover the active section

## Reference analysis

The reference was a 12-second phone recording of a laptop screen. Frames were extracted with AVFoundation at 1-second intervals.

**Observed:** aerial three-quarter stadium view → smooth fly-in to a block of seat rows with a section number at bottom-left → first-person view at seated height looking across the pitch → fly back out to the aerial view. One continuous scene, no cuts.

**Assumed (not legible at that resolution):** hover treatment, seat state visuals, HUD layout and booking flow. Those are original designs. The venue, brand and interface are not copied.

## Testing

All of the following were executed for this repository:

- `tsc -b --noEmit` clean, `eslint` clean, production build succeeds
- **Vitest: 27 tests** covering seat inventory (count, unique ids, determinism, prices, section ranges, no floating or overlapping seats, accessible seats, distance ordering), pricing, hold expiry, status resolution, checkout validation, reference format, group suggestions, the camera state machine, permissions during transitions, path planning and collision, and per-seat preview pose
- **Playwright: 9 tests** (headless Chromium with SwiftShader): intro → overview → section transition; exact raycast seat picking, sold-seat rejection, multi-select and duplicate prevention; plain click flying into first-person; rapid transition interruption; preview and back restoring the section; VIP vs balcony eye positions; hold expiry; checkout validation; ticket generation and download; quality switching; filters; 2D seat map booking; reduced motion; mobile overflow

Not covered: Safari and Firefox, physical iOS and Android devices, screen readers, long-session memory profiling.

## Measured performance

Only software-rendered numbers exist (`docs/perf-headless-swiftshader.json`): about 10 fps at 390 × 844 under SwiftShader, 26 draw calls, about 267k triangles, 7,760 seats. **These are not GPU numbers.** The 60 FPS target on real hardware is **unverified**, so no hardware figure is claimed. The app renders correctly on an Apple M3 in a real browser, but no frame-time capture was taken there.

## Project structure

```
src/
  components/
    arena/            Scene, Architecture, StageRig, Seats, SectionLayer, Picker, CameraRig
      architecture/   bowl.ts (procedural tiers, shell, rim, rails, glow, ground)
    interface/        Header, Intro, SectionPanel, Controls, SeatTray, PreviewPanel, Overlays, Filters/Settings
    booking/          Drawer, Cart, Checkout, SeatMapPanel (2D)
    tickets/          TicketView, ticketRenderer (canvas + QR)
  engines/
    arenaSpec.ts      dimensions, collision solids
    seatingGenerator/ procedural seat and section generation
    cameraMachine.ts  pure state machine and permissions
    cameraPlanner.ts  poses and validated paths
    director.ts       GSAP camera director
    booking.ts        pricing, holds, validation, suggestions
    seatSelection.ts  filter matching
  data/               categories, event info, inventory singleton
  store/              Zustand store (+ localStorage persistence)
  utils/              geometry builder, quality presets, stats
tests/
  unit/               Vitest
  e2e/                Playwright
docs/
  screenshots/        QA captures
```

## Known limitations

- Holds and purchases are client-side only (`localStorage`); no real multi-user booking or payments
- Real-GPU frame rate, other browsers and touch devices are unverified
- Seat previews are geometric: no crowd or people occlusion
- Lighting uses a few point lights and baked vertex colours; there are no shadow maps
- No interaction video recording is included, only screenshots
- Debug hooks (`window.__director`, `__store`, `__inventory`, `__AURENA__`) stay enabled for the browser tests

## Asset credits and licensing

No external 3D models, textures, fonts or HDR maps are used. All geometry is procedural, text is canvas-drawn with system fonts, and reflections use procedural light panels.

Open-source libraries: three, @react-three/fiber, @react-three/drei, @react-three/postprocessing, postprocessing, n8ao, gsap, zustand, qrcode, react, tailwindcss, vite, vitest, Playwright. See `package.json` for versions and each project for its licence. GSAP is used under its standard free licence.

This project is released under the MIT License (see `LICENSE`).

---

<div align="center">

**Designed & Developed by Andreas**

</div>
