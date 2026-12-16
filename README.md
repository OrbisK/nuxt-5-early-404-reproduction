# Early 404 runs plugins on the server despite `ssr: false` route rule → OOM

Nuxt `5.0.0-alpha.0`, nitro `3.0.261211-rc`, Node 26.

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  routeRules: { '/**': { ssr: false } },
})

// app/plugins/session.ts
export default defineNuxtPlugin(async () => {
  await $fetch('/api/session').catch(() => {})
})
```

Plus one page (`app/pages/index.vue`). The plugin stands for a typical
client-only auth setup: `/api/*` goes to a backend behind the same reverse proxy
(for example, cookie-based SPA auth with Laravel Sanctum), so the app calls it
through a relative path.

## Reproduce

```sh
pnpm install
pnpm build
PORT=3000 node --max-old-space-size=256 .output/server/index.mjs
curl -i localhost:3000/does-not-exist
```

## Expected

A 404 without running app code on the server, as with global `ssr: false`.

## Actual

The request never answers, and the process dies with `JavaScript heap out of memory`.

## Cause

With early 404, an unmatched path renders the error page **on the server**,
including app plugins, even though the route rule says `ssr: false`. If you
replace the plugin body with
`console.log('plugin on server:', useRequestURL().pathname)`, it logs for
`/does-not-exist` and never for `/`.

Any plugin that fetches a same-origin path without a page therefore loops:
`/does-not-exist` → early 404 → SSR error page → plugin → `$fetch('/api/session')`
(in-process, not through the proxy) → early 404 → …

## Matrix (`GET /does-not-exist`)

| config                                                          | Nuxt 4.7.1      | Nuxt 5.0.0-alpha.0 |
| --------------------------------------------------------------- | --------------- | ------------------ |
| `routeRules: { '/**': { ssr: false } }`                         | 200 (SPA shell) | **OOM crash**      |
| `routeRules: { '/**': { ssr: false } }` + `experimental.early404: false` | 200    | 200                |
| `ssr: false`                                                    | 200             | 404 (no plugins run) |
| without the plugin                                              | 200             | 404                |

## Related

- nuxt/nuxt#37567: turned early 404 on by default.
- nuxt/nuxt#35505 (open PR) / nuxt/nuxt#14178: generic recursive-SSR-fetch detection. It would turn
  the crash into a 508, but plugins would still run on the server under
  `ssr: false`.
- nuxt/nuxt#35320 (open PR) / nuxt/nuxt#20909: skip plugins during server error renders.
