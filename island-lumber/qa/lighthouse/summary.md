# Lighthouse results

Production build served by `vite preview`; Lighthouse 13 in headless Chromium without a GPU.
Mobile = Lighthouse default (Moto G Power, simulated slow 4G, 4x CPU slowdown). Desktop = Lighthouse desktop preset.

| Page | Form factor | Performance | Accessibility | Best practices | SEO | FCP | LCP | CLS | TBT | Speed Index | LCP element |
|---|---|---|---|---|---|---|---|---|---|---|---|
| home | mobile | 97 | 100 | 100 | 100 | 1.02 s | 1.02 s | 0.000 | 13 ms | 4.80 s | `` |
| home | desktop | 97 | 100 | 100 | 100 | 0.27 s | 0.27 s | 0.003 | 0 ms | 1.94 s | `` |
| products | mobile | 100 | 100 | 100 | 100 | 0.84 s | 0.84 s | 0.000 | 0 ms | 0.95 s | `` |
| products | desktop | 100 | 100 | 100 | 100 | 0.22 s | 0.22 s | 0.000 | 0 ms | 0.30 s | `` |
| pro | mobile | 100 | 100 | 100 | 100 | 0.79 s | 0.79 s | 0.000 | 17 ms | 1.21 s | `` |
| pro | desktop | 100 | 100 | 100 | 100 | 0.23 s | 0.23 s | 0.000 | 0 ms | 0.28 s | `` |
| careers | mobile | 100 | 100 | 100 | 100 | 0.84 s | 0.84 s | 0.000 | 0 ms | 1.09 s | `` |
| careers | desktop | 100 | 100 | 100 | 100 | 0.22 s | 0.22 s | 0.000 | 0 ms | 0.33 s | `` |

**INP** (mobile timespan on the home page: open and close the menu, open a photo in the lightbox, next photo, close, sound on and off): 120 ms.
A navigation run cannot measure INP; TBT above is its lab stand-in.

Audits scoring under 90:
- home mobile: speed-index, network-dependency-tree-insight, unused-javascript, total-byte-weight, mainthread-work-breakdown
- home desktop: speed-index, network-dependency-tree-insight, unused-javascript, total-byte-weight
- products mobile: network-dependency-tree-insight, unused-javascript
- products desktop: image-delivery-insight, network-dependency-tree-insight, unused-javascript
- pro mobile: network-dependency-tree-insight, unused-javascript
- pro desktop: network-dependency-tree-insight, unused-javascript
- careers mobile: network-dependency-tree-insight, unused-javascript
- careers desktop: network-dependency-tree-insight, unused-javascript
