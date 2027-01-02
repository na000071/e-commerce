# 7. Security headers, search engines and page speed

**Status:** accepted, 2027-01-01

- **Injected scripts do not run.** `src/proxy.ts` gives every page a content policy with a secret for that
  one request. Only the shop's own scripts are allowed, so `strict-dynamic`, which Next.js suggests, is left
  out on purpose. Pages must be built for each request for this to work, which they already were.
- **Other sites cannot frame the shop or send its forms.** The remaining headers are in `next.config.ts`.
- **Links do not load pages in advance.** Each page made 4 to 14 extra requests that saved no time: clicks
  took about 0.2 seconds with and without them. `src/components/ui/link.tsx` shows a thin bar when a page is slow.
- **No `loading.tsx` files.** They send a page before the server knows whether a product exists, so missing
  products would answer "200 OK" and search engines would list them.
- **One switch opens the site to search engines.** Setting `previewNotice` to `null` also allows listing and
  announces the sitemap. Until then every page asks not to be listed.
- **Filtered views name the full list as their preferred address**, so copies do not compete in search results.
- **Product details for search engines come from the same data as the page.** Ratings appear only once real
  reviews exist, and nothing is claimed that the shop has not written.
- **Browser tests fail on any script error or blocked content**, not only on what they look for.

## Measured on a simulated slow phone

| | Homepage | Shop | Product | Cart |
|---|---|---|---|---|
| Main content visible | 1.2 s | 1.1 s | 1.3 s | 1.2 s |
| Downloaded | 218 KB | 219 KB | 220 KB | 218 KB |
| Movement while loading | 0 | 0 | 0 | 0 |

4 times slower processor, 1.6 Mbit/s and 150 ms delay, on a laptop, with drawings instead of photographs.
Measure again on the real host with real photographs.

## Still to do

- A person who uses a screen reader should try the shop. Automatic checks find only some problems.
- Another company's script, such as analytics, needs its address added to the content policy.
