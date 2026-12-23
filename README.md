# Orbit — Delivery in another dimension

A playful 3D delivery viewer, now a standalone React and MapLibre application. Orbit's original animation, riding view, orbit camera, mini-map, status scenes, map controls and arrival estimate cards have been preserved from the hosted edition, without any ChatGPT account or hosting dependency.

## Run locally

Node.js 22.13+ is required.

```sh
npm ci
npm test
npm run dev
npm run build
```

Deploy the `dist/` build output with GitHub Pages (base paths are relative). Demo mode runs without any backend. Maps use the online OpenFreeMap service. The illustrative demo route connects publicly accessible roads in central Jakarta using OSM and OSRM routing; no actual delivery information is included. © OpenStreetMap contributors (ODbL).

## Live tracking

The original hosted edition included a server-side Grab integration. GitHub Pages cannot execute APIs, and Grab did not allow cross-origin browser requests from the GitHub Pages origin during migration testing. This app tries direct tracking when given a full Grab URL, but direct access may fail. Demo mode remains available.

To use live tracking, deploy the included optional independent relay, for example to your own Cloudflare Workers account. This is not deployed automatically, and there is no default remote relay. Configure a dedicated origin if deploying the page elsewhere. The relay only resolves validated Grab share links and only accesses Grab's tracking API. It does not store delivery records. You can configure a rate limit/access gate on your Worker if exposing it to the public; CORS is not authentication.

```sh
cd relay
npx --yes wrangler deploy
```

Open **Live tracking setup (optional)** in Orbit and enter your Worker endpoint, e.g. `https://orbit-tracking-relay.example.workers.dev/track`. Then paste a valid Grab shared tracking link. Full and short links are supported by the relay, subject to Grab's availability. Use only a relay you control and trust: it receives the tracking link and tracking metadata. Orbit itself holds the tracking link, rider details and route in page memory; it does not store them in localStorage or transmit them to ChatGPT. The basemap service receives conventional map tile requests as you view areas on the map.

Grab controls access to its tracking data; the relay does not bypass authentication, session expiry, or access restrictions. Live tracking with an actual active link has not been verified after migration. Orbit is an independent project, not affiliated with Grab.

## Included source

- `app/`: original viewer and CSS, with static browser entry point.
- `components/`: original map, camera, ETA and status components.
- `lib/`: 3D model, route animation, and tracking transport.
- `relay/`: optional standalone Worker based on the original server handler.
- `tests/`: offline transport and rider-motion regression checks.

Third-party dependencies retain their original licenses. No hosted Site identity, API credentials, runtime data or repository history is included.
