# Birdar - Revised Specification

## Overview

Birdar is a web app that surfaces recent bird sightings in your area on a live map, color-coded by rarity, to inspire you to go outside and find nature around you.

**Core flow:** Open Birdar -> see your location on a map -> see pins of recent bird sightings -> pins are color-coded by rarity -> click a pin -> modal shows bird info (name, scientific name, photo, call audio, summary).

---

## Spec Corrections & Research Findings

### eBird API (Bird Observation Data)

**Endpoint:** `https://api.ebird.org/v2/data/obs/geo/recent` - nearby recent observations
**Notable endpoint:** `https://api.ebird.org/v2/data/obs/geo/recent/notable` - this is key for rarity

**Critical findings:**
- **No CORS support.** eBird API cannot be called from the browser. All eBird calls MUST go through Next.js Route Handlers.
- **Rate limit:** 10,000 requests/day. With server-side caching (5-min TTL, rounded lat/lng keys) and 30-second polling, we'll be well under this limit.
- **Auth:** API key via `X-eBirdApiToken` request header. Already have one in `.env.local`.
- **"Rarity" is built-in.** The spec said rarity is "determined by observations of that species in the area as well as confirmed status." This is partially right - eBird has a dedicated **Notable Observations** endpoint (`/recent/notable`) that returns sightings flagged as rare/unusual for the region by eBird's review system. We do NOT need to compute rarity ourselves. We should use two endpoints:
  1. `/geo/recent` for common/regular sightings
  2. `/geo/recent/notable` for rare/notable sightings
  - Notable birds get a "rare" color code. Common birds are further differentiated by observation count (`howMany` field) - a flock of 50 is more visually interesting than a lone sighting.
- **Returned data per observation:** `comName`, `sciName`, `speciesCode`, `lat`, `lng`, `locName`, `obsDt`, `howMany`, `obsValid`, `obsReviewed`. No photo, no audio - those come from other APIs.
- **Query params:** `lat`, `lng`, `dist` (radius in km, max 50, default 25), `back` (days back, max 30, default 14), `maxResults`.

**Revised rarity model (simpler, no hacks):**
| Tier | Source | Visual |
|------|--------|--------|
| Notable/Rare | `/geo/recent/notable` | Warm accent color (amber/orange), larger circle |
| Common | `/geo/recent` minus notable | Neutral color (teal/green), circle size scales with `howMany` count |

The original spec mentioned "unconfirmed" as more exciting. eBird's notable endpoint already handles this - unconfirmed sightings of rare species show up as notable. We don't need a separate dimension for confirmed/unconfirmed. For common birds, the `howMany` count adds visual interest - a large flock gets a bigger dot.

---

### XenoCanto API (Bird Call Audio)

**Endpoint:** `https://xeno-canto.org/api/3/recordings?query=...&key=YOUR_KEY`

**Critical findings:**
- **API v3 is current** (v2 is dead, returns errors). Must use v3.
- **API key is required** (as of October 2025). Register at xeno-canto.org, key appears on Account Page. Add to `.env.local` as `XENO_CANTO_API_KEY`. Already added to `.env.local`.
- **Must use explicit tags.** Generic searches are gone in v3. Use `en:"Northern Cardinal"` or `sp:cardinalis` - not just "Northern Cardinal".
- **CORS is enabled**, but all data fetching goes through Route Handlers. No direct client-side API calls to any external service.
- **Audio is MP3 only.** The `file` field gives a direct download URL streamable via `<audio>` element.
- **Quality ratings:** A (best) through E (worst). Filter with `q:A` or `q_gt:C` in the query. Strategy: request `q:A type:song` first, fall back to `q_gt:C` if no results.
- **Rate limit:** ~1,000 requests/hour (fair-use guideline). With caching per species, this is fine - we only need to fetch audio once per species, not per observation.
- **Attribution required.** Every recording has a `lic` field (Creative Commons license) and `rec` field (recordist name). We must display attribution: "Recording by {rec}, via xeno-canto.org".

---

### Wikipedia API (Bird Summary & Photos)

**Endpoint:** `https://en.wikipedia.org/api/rest_v1/page/summary/{title}`

**Critical findings:**
- **No API key needed.** Completely open, no auth.
- **CORS fully enabled** (`access-control-allow-origin: *`). Can be called from client. However, for caching efficiency, should go through Route Handler.
- **Rate limit:** 200 requests/second. Extremely generous. Not a concern.
- **Must set User-Agent header.** Wikimedia policy requires a descriptive `User-Agent` or `Api-User-Agent` header: `BirdarApp/1.0 (https://birdar.app; contact@example.com)`.
- **Works with both common names and scientific names.** Wikipedia has redirects from scientific names to article pages. `Turdus_migratorius` and `American_Robin` both work (use underscores for spaces).
- **Returns everything we need in one call:** `extract` (plaintext summary), `thumbnail` (image URL + dimensions), `originalimage` (full-res), `content_urls` (link to full article), `description` (short tagline).
- **Image attribution required.** Images are CC BY-SA typically. To get full license info, need a second call to the Action API `imageinfo` endpoint. For MVP, a generic "Image via Wikipedia, CC BY-SA" attribution line is acceptable.

---

### Mapbox (Map Display)

**Libraries:** `mapbox-gl` v3.x + `react-map-gl` v8.x (import from `react-map-gl/mapbox`)

**Critical findings:**
- **Free tier:** 50,000 map loads/month. A map load = one `Map` initialization. After init, all interactions (pan, zoom, etc.) are free. More than enough for a personal/small-scale project.
- **Next.js App Router setup:** Map component MUST be a client component (`"use client"`). Parent should import it via `next/dynamic` with `ssr: false` to avoid SSR issues with `window`.
- **Token handling:** Mapbox public tokens are designed to be client-side. Use `NEXT_PUBLIC_MAPBOX_TOKEN` env var. Add URL restrictions in Mapbox dashboard for production.
- **Clustering:** Built-in via GeoJSON source with `cluster: true`. Uses Supercluster (runs in Web Worker, handles millions of points). This is the right approach for dense sighting data.
- **Marker styling:** Use data-driven circle layers, NOT individual HTML `<Marker>` components. Circle layers render via WebGL and handle thousands of points. HTML markers struggle past a few hundred. Color-code via `match` expression on a rarity property.
- **Live updates:** Call `source.setData(newGeoJSON)` on refresh - does not reinitialize the map. Pair with TanStack Query's `refetchInterval`.

**Revised approach for markers:**
- Use a GeoJSON source with all observation data
- Circle layer with data-driven `circle-color` based on rarity tier
- On click, query rendered features and show modal
- Cluster at lower zoom levels, uncluster as user zooms in

---

### Tailwind CSS V4 (Styling)

**Version:** v4.2.0 (stable, released Feb 2026)

**Critical findings:**
- **CSS-first configuration.** No `tailwind.config.js`. All design tokens go in CSS via `@theme` directive. This is already partially set up in the project (`globals.css` uses `@theme inline`).
- **Design tokens auto-generate utilities.** `--color-primary: oklch(...)` in `@theme` automatically creates `bg-primary`, `text-primary`, `border-primary`, etc.
- **Dark mode:** Default uses `prefers-color-scheme`. For toggle support, add `@custom-variant dark (&:where(.dark, .dark *));` and toggle `.dark` class on `<html>`.
- **PostCSS plugin:** `@tailwindcss/postcss` (already in the project's `devDependencies`).
- **Existing project uses `@theme inline`** which exposes tokens as CSS custom properties. We should switch to `@theme` (without `inline`) for cleaner token management and then selectively use `inline` only where needed.

**Design token strategy:**
```css
@theme {
  /* Semantic colors - easy to swap for themes */
  --color-surface: oklch(...);
  --color-on-surface: oklch(...);
  --color-primary: oklch(...);
  --color-accent: oklch(...);
  --color-rare: oklch(...);      /* Notable bird pin color */
  --color-common: oklch(...);    /* Regular bird pin color */

  /* Typography */
  --font-display: var(--font-outfit), sans-serif;
  --font-body: var(--font-rubik), sans-serif;

  /* Spacing, radius, shadows... */
}
```

---

### Fonts

**Rubik** (body text) and **Outfit** (display/headings) - both are variable fonts on Google Fonts.

Use `next/font/google` for automatic self-hosting (no runtime Google requests, zero layout shift):

```tsx
import { Rubik, Outfit } from "next/font/google";
const rubik = Rubik({ subsets: ["latin"], variable: "--font-rubik" });
const outfit = Outfit({ subsets: ["latin"], variable: "--font-outfit" });
```

Apply CSS variables to `<html>`, then reference in `@theme` block.

---

### Animation (Motion, formerly Framer Motion)

**Package:** `motion` (NOT `framer-motion` - it was rebranded)
**Import:** `import { motion } from "motion/react"`

**Critical findings:**
- Must use `"use client"` on any component using Motion.
- SSR compatible - renders `initial` state on server, animates on hydration.
- Use `<LazyMotion features={domAnimation}>` to reduce bundle size.
- Shared layout animations (page transitions with `<AnimatePresence>`) have known issues with App Router. Avoid for MVP - stick to per-component animations (fade-in, scale, etc.).

---

### TanStack Query (Data Fetching)

**Version:** v5.90+ (compatible with React 19 + Next.js 16)

**Setup pattern:**
1. Client component `Providers` wrapping `QueryClientProvider`
2. `staleTime: 30_000` (30s) to prevent double-fetch on hydration
3. `refetchInterval: 30_000` for live polling of bird data
4. DevTools for development

**Critical findings:**
- **Use Route Handlers as API proxy.** Client -> `/api/birds/nearby` -> eBird. Keeps API keys server-side.
- **Server-side caching in Route Handlers.** Simple in-memory `Map<string, {data, timestamp}>` with 5-min TTL. Cache key = rounded lat/lng + endpoint. This prevents hitting eBird's 10k/day limit.
- **Do NOT use Next.js fetch caching for Route Handlers.** Set `export const dynamic = 'force-dynamic'` on Route Handlers. Manage caching explicitly with the in-memory cache.
- **Polling frequency:** 30 seconds. `refetchIntervalInBackground: false` to stop polling when tab is hidden.

---

### Vercel Deployment

**Hobby plan limits (critical):**
| Resource | Limit |
|---|---|
| Function invocations | 150,000/month |
| Serverless function timeout | 10 seconds |
| Bandwidth | 100 GB/month |

**Invocation budget math:**
- If a user polls every 30s, and each poll hits 1 Route Handler (nearby birds, which fetches both common + notable server-side), that's 2 invocations/minute = 120/hour.
- 150K invocations / 180 per hour = ~833 hours of active use/month.
- For a single user browsing 2 hours/day: 360 invocations/day = 10,800/month. Comfortable.
- For 10 concurrent users: 108K/month. Tight but viable.
- **Mitigation:** Server-side cache means most invocations return cached data without hitting external APIs. The cost per invocation is low.

**10-second timeout:** Sufficient for proxying eBird/XenoCanto/Wikipedia calls (all respond in <2s typically). Not a concern.

---

## Revised Architecture

```
Browser
  ├── Map (react-map-gl, client component, dynamic import)
  │   ├── GeoJSON Source (bird observations as FeatureCollection)
  │   ├── Circle Layer (data-driven color by rarity)
  │   └── Cluster Layer (auto-cluster at low zoom)
  ├── Bird Detail Modal (Motion animations)
  │   ├── Name + Scientific Name (from eBird)
  │   ├── Photo (from Wikipedia)
  │   ├── Summary (from Wikipedia)
  │   ├── Audio Player (from XenoCanto, <audio> element)
  │   └── Attribution line
  └── TanStack Query (polling every 30s)
       └── Calls Next.js Route Handlers

Next.js Route Handlers (server-side)
  ├── GET /api/birds/nearby?lat=...&lng=...
  │   ├── Check in-memory cache (5-min TTL, rounded coords)
  │   ├── If miss: call eBird /geo/recent + /geo/recent/notable
  │   ├── Merge & dedupe, tag each as "common" or "notable"
  │   └── Return as GeoJSON FeatureCollection
  ├── GET /api/birds/[speciesCode]/info
  │   ├── Check cache (long TTL - species info doesn't change)
  │   ├── If miss: call Wikipedia /page/summary/{name}
  │   └── Return summary + image URLs
  └── GET /api/birds/[speciesCode]/audio
      ├── Check cache (long TTL)
      ├── If miss: call XenoCanto /api/3/recordings?query=en:"{name}" q:A type:song
      └── Return top recording URL + attribution
```

---

## What Changed from the Original Spec

| Topic | Original Spec | Revised |
|-------|--------------|---------|
| **Rarity system** | "Determined by observations + confirmed status" - implied custom computation | Use eBird's built-in Notable endpoint. Two tiers: common and notable. No custom rarity algorithm needed. |
| **eBird CORS** | Not mentioned | No CORS. Must proxy through Route Handlers. |
| **XenoCanto API** | "Find sample calls via XenoCanto API" | v3 required, API key required (not just open), must use explicit search tags |
| **Framer Motion** | "Animations are handled by Framer Motion" | Package renamed to `motion`, import from `motion/react` |
| **Polling** | "Polls bird data source periodically" | 30-second interval via TanStack Query `refetchInterval`, stops when tab hidden |
| **Tailwind config** | "Design tokens" (vague) | CSS-first `@theme` directive, no tailwind.config.js, semantic color tokens |
| **Caching** | "Properly cache API calls" (vague) | Server-side in-memory Map with TTL per cache key. Species info cached for hours. Observation data cached for 5 min. |
| **Mapbox markers** | "Pings on the map" (implied HTML markers) | WebGL circle layers with data-driven styling + clustering. HTML markers would not scale. |
| **Wikipedia** | "Summary stats from Wikimedia/pedia" | Single `/page/summary/` call gives text + photo + links. No auth needed. Attribution required. |
| **Map library** | "Mapbox as the primary display" | `react-map-gl` v8 + `mapbox-gl` v3. Dynamic import with `ssr: false`. |
| **Geolocation** | Implied | Browser Geolocation API, must handle permission denial gracefully (fallback to manual location / default city) |

---

## API Keys Needed

| Service | Env Variable | How to Get |
|---------|-------------|------------|
| eBird | `EBIRD_API_KEY` | Already have it. Request at https://ebird.org/api/keygen |
| Mapbox | `NEXT_PUBLIC_MAPBOX_TOKEN` | Already have it (currently named `MAPBOX_PUBLIC_TOKEN` - rename to `NEXT_PUBLIC_` prefix for client access) |
| XenoCanto | `XENO_CANTO_API_KEY` | Register at xeno-canto.org, verify email, get key from Account Page |
| Wikipedia | None needed | No auth required |

**Action item:** Rename `MAPBOX_PUBLIC_TOKEN` to `NEXT_PUBLIC_MAPBOX_TOKEN` in `.env.local`. The `NEXT_PUBLIC_` prefix is required by Next.js for client-side access.

---

## Dependencies to Install

```bash
npm install react-map-gl mapbox-gl                    # Map
npm install @tanstack/react-query @tanstack/react-query-devtools  # Data fetching
npm install motion                                     # Animation
npm install lucide-react                               # Icons
```

The project already has: `next@16.1.6`, `react@19.2.3`, `tailwindcss@^4`, `@tailwindcss/postcss@^4`.

---

## Resolved Decisions

1. **Default location:** San Francisco (37.7749, -122.4194) when geolocation is denied.
2. **Observation cap:** `maxResults=100` for common birds + all notable. Rely on clustering for density.
3. **Audio:** Play button in the bird detail popup. No autoplay.
4. **Mobile:** Push for mobile-friendly design (responsive modal, touch-friendly controls), but prioritize desktop-first given time constraints.
5. **Attribution:** Small attribution line at the bottom of the bird detail modal for both Wikipedia images and XenoCanto recordings.
