# early 404 + `ssr: false` route rule: unknown paths crash the server

Nuxt `5.0.0-alpha.0`, nitro `3.0.261211-rc`, Node 26.

A client-only app (`routeRules: { '/**': { ssr: false } }`) whose plugin loads the
session from a same-origin API. In production a reverse proxy sends `/api/*` to the
backend (the usual setup for cookie-based SPA auth such as Laravel Sanctum), so
the plugin uses the relative path `/api/session`.

## Reproduce

```sh
pnpm install
pnpm build
PORT=3000 node --max-old-space-size=256 .output/server/index.mjs
curl -i localhost:3000/does-not-exist
```

## Expected

A 404 with the error page, as with global `ssr: false`, or the SPA shell, as on
Nuxt 4.

## Actual

The request never answers, and the process dies with
`FATAL ERROR: Reached heap limit Allocation failed - JavaScript heap out of memory`.

1. `/does-not-exist` matches no page, so early 404 throws.
2. The error page is rendered **on the server**, even though the route rule says
   `ssr: false`, so the plugins run.
3. The session plugin calls `$fetch('/api/session')`. On the server, that is an
   in-process request to Nuxt itself, not to the reverse proxy.
4. `/api/session` matches no page either, so it goes back to step 1, with no
   limit.

The first request to any unknown URL (a bot probing `/wp-login.php`, an old
bookmark) takes the server down.

## Matrix

| config                                   | Nuxt 4.7.1                | Nuxt 5.0.0-alpha.0     |
| ---------------------------------------- | ------------------------- | ---------------------- |
| `routeRules: { '/**': { ssr: false } }`  | 200 (SPA shell)           | **OOM crash**          |
| ... + `experimental: { early404: false }`| —                         | 200 (SPA shell)        |
| `ssr: false`                             | 200 (SPA shell)           | 404 error page         |
| full SSR (no config)                     | OOM crash (also on `/`)   | OOM crash (also on `/`)|

The full-SSR row is the same loop and already happens on Nuxt 4. With full SSR
the code clearly runs on the server, though. With `ssr: false` it is surprising
that it runs there at all.

## Suggestions

- Respect the `ssr: false` route rule when rendering the error page for early
  404s. Global `ssr: false` already does: it returns 404 without running plugins.
- Guard against an error-page render recursing into itself through internal
  fetches, for example with a depth header on in-process requests.
