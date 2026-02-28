# Birdar - Implementation Plan

Phased plan. Each phase ends with something testable in the browser.

---

## Phase 0: Project Scaffolding

Get the foundation in place so every subsequent phase can build on it. Nothing visible yet, but the app should compile and run.

### 0.1 Install all dependencies

```bash
npm install react-map-gl mapbox-gl @tanstack/react-query @tanstack/react-query-devtools motion lucide-react
```

### 0.2 Fix environment variables

In `.env.local`:
- Rename `MAPBOX_PUBLIC_TOKEN` to `NEXT_PUBLIC_MAPBOX_TOKEN` (required by Next.js for client-side access).
- Add `XENO_CANTO_API_KEY=<key>` (already done per user).
- `EBIRD_API_KEY` stays as-is (server-side only, no prefix needed).

### 0.3 Set up `globals.css` with design tokens

Replace the current `globals.css` content. Define all design tokens via `@theme`:

```css
@import "tailwindcss";

@theme {
  --color-surface: oklch(0.98 0.005 90);
  --color-surface-elevated: oklch(1 0 0);
  --color-on-surface: oklch(0.2 0.02 260);
  --color-on-surface-muted: oklch(0.55 0.02 260);
  --color-primary: oklch(0.55 0.15 160);
  --color-primary-light: oklch(0.75 0.1 160);
  --color-accent: oklch(0.7 0.18 55);
  --color-accent-light: oklch(0.85 0.12 55);
  --color-rare: oklch(0.7 0.18 55);
  --color-common: oklch(0.6 0.15 170);
  --color-border: oklch(0.9 0.01 90);

  --font-display: var(--font-outfit), system-ui, sans-serif;
  --font-body: var(--font-rubik), system-ui, sans-serif;

  --radius-sm: 0.375rem;
  --radius-md: 0.75rem;
  --radius-lg: 1rem;
  --radius-xl: 1.5rem;
  --radius-full: 9999px;

  --shadow-sm: 0 1px 2px oklch(0.2 0 0 / 0.05);
  --shadow-md: 0 4px 12px oklch(0.2 0 0 / 0.08);
  --shadow-lg: 0 12px 32px oklch(0.2 0 0 / 0.12);
}
```

These are rough starter values. Colors and exact tokens will be refined later during styling passes. The point is to establish the token architecture now so we never hardcode colors.

Also include basic dark mode support via `@custom-variant` and `:root` / `.dark` overrides for the semantic color tokens.

### 0.4 Set up fonts in `layout.tsx`

- Import `Rubik` and `Outfit` from `next/font/google`.
- Create CSS variable bindings: `--font-rubik`, `--font-outfit`.
- Apply both variable classes to `<html>`.
- Update metadata (title: "Birdar", description).

### 0.5 Set up TanStack Query provider

Create `app/providers.tsx`:
- `"use client"` component.
- `QueryClientProvider` with `QueryClient` initialized via `useState`.
- Default options: `staleTime: 30_000`.
- Include `ReactQueryDevtools` in dev.

Wrap `{children}` in `layout.tsx` with `<Providers>`.

### 0.6 Create the server-side cache utility

Create `lib/cache.ts`:
- Export `getCached<T>(key: string, ttlMs: number): T | null`
- Export `setCache(key: string, data: unknown): void`
- Simple `Map<string, { data: unknown; timestamp: number }>` implementation.
- This is used by all Route Handlers to avoid redundant external API calls.

### 0.7 Verify it compiles

Run `npm run dev`. The page should load (blank/default content is fine). No errors in terminal. TanStack Query devtools icon should appear in bottom corner.

**Checkpoint: App compiles, tokens are defined, providers are wired, cache utility exists.**

---

## Phase 1: Map on Screen

Get a Mapbox map rendering in the browser with the user's location.

### 1.1 Create the geolocation hook

Create `hooks/use-geolocation.ts`:
- `"use client"` hook.
- Call `navigator.geolocation.getCurrentPosition()` on mount.
- Return `{ latitude, longitude, loading, error }`.
- Default fallback: San Francisco (37.7749, -122.4194) if denied or unavailable.
- Store last known location in `localStorage` for faster subsequent loads.

### 1.2 Create the map component

Create `components/birdar-map.tsx`:
- `"use client"` component.
- Import `Map` from `react-map-gl/mapbox` and `mapbox-gl/dist/mapbox-gl.css`.
- Accept props: `latitude`, `longitude` (initial center).
- Render a full-viewport `<Map>` with:
  - `mapboxAccessToken={process.env.NEXT_PUBLIC_MAPBOX_TOKEN}`
  - `mapStyle="mapbox://styles/mapbox/outdoors-v12"` (good for nature/birding context)
  - `initialViewState={{ longitude, latitude, zoom: 12 }}`
  - Full width/height styling.

### 1.3 Dynamic import in page.tsx

In `app/page.tsx`:
- Use `next/dynamic` to import the map component with `{ ssr: false }`.
- Render the map component, passing geolocation coordinates.
- Show a simple loading state while geolocation resolves.

### 1.4 Verify in browser

Map should render full-screen, centered on your current location (or SF). Pan, zoom, tilt should all work.

**Checkpoint: Full-screen Mapbox map, centered on user location.**

---

## Phase 2: Bird Data Pipeline (API Routes)

Build the server-side data pipeline. No UI changes yet - test via browser URL bar or curl.

### 2.1 Create the eBird nearby birds route

Create `app/api/birds/nearby/route.ts`:
- `export const dynamic = 'force-dynamic'`
- `GET` handler accepting query params: `lat`, `lng`.
- Validate params (return 400 if missing).
- Round lat/lng to 2 decimal places for cache key.
- Check cache (5-min TTL).
- If miss:
  - Fetch from eBird `/v2/data/obs/geo/recent` with params: `lat`, `lng`, `dist=25`, `back=14`, `maxResults=100`.
  - Fetch from eBird `/v2/data/obs/geo/recent/notable` with same `lat`, `lng`, `dist=25`, `back=14`.
  - Both calls include `X-eBirdApiToken` header.
  - Merge results: tag each observation with `rarity: "notable"` or `rarity: "common"`. Deduplicate by `obsId` (notable wins if duplicate).
  - Transform into GeoJSON `FeatureCollection`:
    ```json
    {
      "type": "FeatureCollection",
      "features": [{
        "type": "Feature",
        "geometry": { "type": "Point", "coordinates": [lng, lat] },
        "properties": {
          "comName": "...",
          "sciName": "...",
          "speciesCode": "...",
          "howMany": 1,
          "obsDt": "...",
          "locName": "...",
          "rarity": "common" | "notable"
        }
      }]
    }
    ```
  - Cache the result.
- Return the GeoJSON.

### 2.2 Create the bird info route

Create `app/api/birds/[speciesCode]/info/route.ts`:
- `GET` handler, extract `speciesCode` from params.
- Check cache (24-hour TTL - species info doesn't change).
- If miss:
  - We need the common name to query Wikipedia. The client will pass it as a query param: `?name=American+Robin`.
  - Fetch from Wikipedia: `https://en.wikipedia.org/api/rest_v1/page/summary/{name}` (replace spaces with underscores).
  - Include `Api-User-Agent: BirdarApp/1.0` header.
  - Extract: `extract`, `thumbnail.source`, `originalimage.source`, `content_urls.desktop.page`, `description`.
  - Cache the result.
- Return shaped response:
  ```json
  {
    "summary": "...",
    "thumbnailUrl": "...",
    "imageUrl": "...",
    "wikiUrl": "...",
    "description": "Species of bird"
  }
  ```

### 2.3 Create the bird audio route

Create `app/api/birds/[speciesCode]/audio/route.ts`:
- `GET` handler, extract `speciesCode` from params.
- Accept `?name=American+Robin` query param.
- Check cache (24-hour TTL).
- If miss:
  - Fetch from XenoCanto: `https://xeno-canto.org/api/3/recordings?query=en:"${name}" q:A type:song&key=${XENO_CANTO_API_KEY}&per_page=50`.
  - If no results with `q:A`, retry with `q_gt:C`.
  - If still no results, return `null` for audio (graceful degradation).
  - Pick the first recording.
  - Extract: `file` (audio URL), `rec` (recordist), `lic` (license URL), `length`, `type`.
  - Cache the result.
- Return shaped response:
  ```json
  {
    "audioUrl": "https://xeno-canto.org/.../download",
    "recordist": "...",
    "licenseUrl": "...",
    "duration": "0:45",
    "type": "song"
  }
  ```

### 2.4 Test all routes manually

Hit each route in the browser:
- `/api/birds/nearby?lat=37.77&lng=-122.42` - should return GeoJSON.
- `/api/birds/norcar/info?name=Northern+Cardinal` - should return Wikipedia summary.
- `/api/birds/norcar/audio?name=Northern+Cardinal` - should return audio URL.

Verify caching works (second hit should be instant).

**Checkpoint: All three API routes return correct data. Caching works.**

---

## Phase 3: Birds on the Map

Connect the API to the map. Sightings appear as colored dots.

### 3.1 Create TanStack Query hooks

Create `hooks/use-nearby-birds.ts`:
- `useQuery` with key `['birds', 'nearby', lat, lng]`.
- `queryFn` fetches `/api/birds/nearby?lat=${lat}&lng=${lng}`.
- `refetchInterval: 30_000`.
- `refetchIntervalInBackground: false`.
- `enabled: !!lat && !!lng` (don't fetch until we have coordinates).
- Returns the GeoJSON `FeatureCollection`.

Create `hooks/use-bird-info.ts`:
- `useQuery` with key `['bird', 'info', speciesCode]`.
- `queryFn` fetches `/api/birds/${speciesCode}/info?name=${encodeURIComponent(comName)}`.
- `enabled: !!speciesCode` (only fetch when a bird is selected).
- `staleTime: Infinity` (species info never goes stale within a session).

Create `hooks/use-bird-audio.ts`:
- `useQuery` with key `['bird', 'audio', speciesCode]`.
- `queryFn` fetches `/api/birds/${speciesCode}/audio?name=${encodeURIComponent(comName)}`.
- `enabled: !!speciesCode`.
- `staleTime: Infinity`.

### 3.2 Add GeoJSON source and layers to the map

In `birdar-map.tsx`:
- Accept a `geojson` prop (the FeatureCollection from the query).
- Add a `<Source>` component:
  - `id="bird-sightings"`
  - `type="geojson"`
  - `data={geojson}`
  - `cluster={true}`
  - `clusterMaxZoom={14}`
  - `clusterRadius={50}`
- Add cluster layer (`<Layer>`):
  - `id="clusters"`
  - `type="circle"`
  - `filter={["has", "point_count"]}`
  - `paint`: circle-color steps by point_count, circle-radius steps by point_count.
- Add cluster count label layer:
  - `id="cluster-count"`
  - `type="symbol"`
  - `filter={["has", "point_count"]}`
  - `layout`: text-field `["get", "point_count_abbreviated"]`.
- Add unclustered point layer:
  - `id="unclustered-point"`
  - `type="circle"`
  - `filter={["!", ["has", "point_count"]]]}`
  - `paint`:
    - `circle-color`: `["match", ["get", "rarity"], "notable", <rare-color>, <common-color>]`
    - `circle-radius`: For notable, fixed larger size (8). For common, scale with `howMany` using `["interpolate", ["linear"], ["get", "howMany"], 1, 5, 10, 7, 50, 10]`.
    - `circle-stroke-width: 2`, `circle-stroke-color: white` for visibility.
- Add click handler on unclustered points:
  - Use `map.queryRenderedFeatures()` on click.
  - If a feature is clicked, extract its properties and call a callback prop `onBirdSelect(properties)`.
- Add click handler on clusters:
  - Zoom into the cluster on click via `map.easeTo()`.

### 3.3 Wire up the data flow in page.tsx

In `app/page.tsx`:
- Use `useGeolocation()` to get coordinates.
- Use `useNearbyBirds(lat, lng)` to get GeoJSON.
- Pass `geojson.data` to the map component.
- Track `selectedBird` state (null or observation properties).
- Pass `onBirdSelect` callback to map.
- For now, just `console.log` the selected bird (modal comes next phase).

### 3.4 Verify in browser

Map should show colored dots for bird sightings. Notable birds should be a different color. Clusters should form at lower zoom. Clicking a dot should log its properties to console. Data should auto-refresh every 30 seconds (check TanStack Query devtools).

**Checkpoint: Bird sightings render on the map as colored, clustered dots. Clicking logs data. Polling works.**

---

## Phase 4: Bird Detail Popup

Show bird info when a sighting is clicked.

### 4.1 Create the bird detail panel component

Create `components/bird-detail-panel.tsx`:
- `"use client"` component.
- Props: `bird: { comName, sciName, speciesCode, howMany, obsDt, locName, rarity } | null`, `onClose: () => void`.
- When `bird` is not null, render a panel/card overlaying the bottom-right of the map (or bottom sheet approach).
- Structure:
  - **Header:** Common name (large, `font-display`), scientific name (italic, `font-body`, muted).
  - **Rarity badge:** Small pill showing "Notable" or "Common" with appropriate color.
  - **Image section:** Use `useBirdInfo(speciesCode, comName)` to fetch Wikipedia data. Show `thumbnailUrl` as the bird photo. Loading skeleton while fetching.
  - **Summary:** The `extract` text from Wikipedia. 2-3 lines, truncated with "Read more" link to `wikiUrl`.
  - **Audio player section:** Use `useBirdAudio(speciesCode, comName)` to fetch XenoCanto data. Render an `<audio>` element with custom play button (Lucide `Play`/`Pause` icons). Show recordist attribution beneath.
  - **Observation details:** "Spotted {howMany} at {locName} on {obsDt}".
  - **Attribution footer:** "Photo via Wikipedia, CC BY-SA. Recording by {recordist}, via xeno-canto.org."
  - **Close button:** Top-right X button (Lucide `X` icon).

### 4.2 Add Motion animations

- Wrap the panel in `motion.div` with:
  - `initial={{ opacity: 0, y: 20, scale: 0.95 }}`
  - `animate={{ opacity: 1, y: 0, scale: 1 }}`
  - `exit={{ opacity: 0, y: 20, scale: 0.95 }}`
- Wrap in `<AnimatePresence>` in the parent so exit animations work.
- Keep animations small and snappy (`duration: 0.2`, `ease: "easeOut"`).

### 4.3 Create the audio player sub-component

Create `components/audio-player.tsx`:
- `"use client"` component.
- Props: `audioUrl: string | null`, `recordist: string`, `licenseUrl: string`.
- Use `useRef<HTMLAudioElement>` for the audio element.
- State: `isPlaying`, `currentTime`, `duration`.
- Render:
  - Play/Pause toggle button (Lucide icons).
  - Simple progress bar (div with width percentage).
  - Duration text.
- If `audioUrl` is null, show "No recording available" message.

### 4.4 Wire up in page.tsx

- When `selectedBird` is set, render `<BirdDetailPanel>`.
- Wrap in `<AnimatePresence>`.
- Pass `onClose` to clear `selectedBird`.

### 4.5 Verify in browser

Click a bird dot -> panel slides in with photo, summary, and audio player. Play button plays the bird call. Close button dismisses. Animation is smooth.

**Checkpoint: Full bird detail panel with photo, summary, audio, and attribution. Animations work.**

---

## Phase 5: Polish & UX

Refinements to make it feel like a real app.

### 5.1 Loading and error states

- **Initial load:** While geolocation resolves and first bird data fetches, show a centered loading state (spinner or "Finding birds near you..." text with a subtle pulse animation).
- **Map loading:** The dynamic import shows a loading placeholder until Mapbox initializes.
- **Bird detail loading:** Skeleton loaders for the image, summary, and audio sections while Wikipedia/XenoCanto data loads.
- **Error states:** If eBird API fails, show a dismissable toast/banner: "Couldn't fetch bird data. Retrying..." (TanStack Query will auto-retry).
- **No birds found:** If the GeoJSON comes back empty, show a message overlaying the map: "No recent sightings in this area. Try zooming out or moving the map."

### 5.2 Map interaction refinements

- **User location marker:** Add a pulsing blue dot at the user's current location (separate from bird sightings). Use a Mapbox `<Marker>` with a custom CSS-animated div.
- **Cursor:** Change cursor to pointer when hovering over a bird dot (`interactiveLayerIds` prop on `<Map>`).
- **Popup on hover (optional):** Show bird name as a small tooltip on hover over a dot. Only if time permits.
- **Fly-to on re-center:** Add a small "re-center" button (Lucide `Locate` icon) that flies back to the user's location.

### 5.3 Header / branding

- Small top-left overlay on the map with "Birdar" in `font-display`, subtle background blur.
- Optional: small indicator showing "Live - 47 birds nearby" with a pulsing dot to indicate the feed is active.

### 5.4 Responsive / mobile considerations

- Bird detail panel: on small screens (`< md` breakpoint), render as a bottom sheet taking ~60% of the screen height instead of a side panel.
- Map controls (zoom, re-center) should be touch-friendly sized (min 44px tap target).
- Font sizes scale appropriately.

### 5.5 Final styling pass

- Refine design token values (exact colors, shadows, radii) to match the "bright and airy with a touch of brutalism" aesthetic described in the original spec.
- Ensure the map style (`outdoors-v12` or a custom style) complements the UI.
- Test dark mode if time permits.

**Checkpoint: App feels polished - loading states, error handling, location marker, branding, responsive layout.**

---

## File Structure (Final)

```
app/
  layout.tsx              # Root layout, fonts, metadata
  page.tsx                # Main page, geolocation + map + panel orchestration
  providers.tsx           # TanStack Query provider (client component)
  globals.css             # Tailwind imports + design tokens
  api/
    birds/
      nearby/
        route.ts          # GET - eBird nearby + notable, returns GeoJSON
      [speciesCode]/
        info/
          route.ts        # GET - Wikipedia summary + image
        audio/
          route.ts        # GET - XenoCanto recording

components/
  birdar-map.tsx          # Map with sources, layers, click handlers (client) <><> just call this map
  bird-detail-panel.tsx   # Bird info overlay/panel (client) <><> just call this detail panel
  audio-player.tsx        # Custom audio player (client)

hooks/
  use-geolocation.ts      # Browser geolocation hook
  use-nearby-birds.ts     # TanStack Query hook for nearby birds
  use-bird-info.ts        # TanStack Query hook for Wikipedia data
  use-bird-audio.ts       # TanStack Query hook for XenoCanto data

lib/
  cache.ts                # Server-side in-memory cache utility <><> is this the right approach? is there no prebuilt utility for this? surely we don't need to roll this ourselves?
  types.ts                # Shared TypeScript types (BirdObservation, GeoJSON shapes, API responses)
```

---

## Type Definitions (lib/types.ts)  <><> strict prohibition on anys please.

Define these up front so all modules share the same shapes:

```typescript
// eBird API response shape (per observation)
interface EBirdObservation {
  speciesCode: string;
  comName: string;
  sciName: string;
  locName: string;
  obsDt: string;
  howMany: number;
  lat: number;
  lng: number;
  obsValid: boolean;
  obsReviewed: boolean;
  subId: string;
}

// Our enriched observation (after merging common + notable)
interface BirdSighting {
  speciesCode: string;
  comName: string;
  sciName: string;
  locName: string;
  obsDt: string;
  howMany: number;
  lat: number;
  lng: number;
  rarity: 'common' | 'notable';
}

// Wikipedia API response (shaped by our route handler)
interface BirdInfo {
  summary: string;
  thumbnailUrl: string | null;
  imageUrl: string | null;
  wikiUrl: string;
  description: string;
}

// XenoCanto response (shaped by our route handler)
interface BirdAudio {
  audioUrl: string;
  recordist: string;
  licenseUrl: string;
  duration: string;
  type: string;
}
```

---

## Execution Order Summary

| Phase | What you get | Estimated complexity |
|-------|-------------|---------------------|
| **0** | App compiles, tokens defined, providers wired, cache utility | Foundation work |
| **1** | Full-screen map centered on user | First visual output |
| **2** | Three working API routes (testable via URL) | Backend complete |
| **3** | Colored bird dots on map, clustering, click interaction | Core feature working |
| **4** | Bird detail panel with photo, summary, audio | Feature complete |
| **5** | Loading states, error handling, location marker, responsive | Polish |

Each phase is independently testable. If time runs out after Phase 4, you have a fully functional app. Phase 5 is polish.
