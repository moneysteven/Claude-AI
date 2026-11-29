# Lighthouse results

Production build served by `vite preview`; Lighthouse 13 in headless Chromium without a GPU.
Without a GPU the site starts in its lite tier here (static rings image, no WebGL), so on desktop the rings image is the LCP element; on a device with a GPU the rings are drawn by WebGL and the hero H1 is. On phones the four-line sub-line is larger than the two short H1 lines (both hero text, same first frame).
Mobile = Lighthouse default (Moto G Power, simulated slow 4G, 4x CPU slowdown). Desktop = Lighthouse desktop preset.

| Page | Form factor | Performance | Accessibility | Best practices | SEO | FCP | LCP | CLS | TBT | Speed Index | LCP element |
|---|---|---|---|---|---|---|---|---|---|---|---|
| home | mobile | 98 | 100 | 100 | 100 | 1.04 s | 1.04 s | 0.000 | 28 ms | 4.34 s | `main#main > section#top > div.hero__copy > p.hero__sub` |
| home | desktop | 97 | 100 | 100 | 100 | 0.27 s | 1.21 s | 0.000 | 0 ms | 1.11 s | `main#main > section#top > picture.hero__rings > img` |
| products | mobile | 100 | 100 | 100 | 100 | 0.84 s | 0.84 s | 0.000 | 1 ms | 1.07 s | `body > main#main > section.page-head > h1#page-title` |
| products | desktop | 100 | 100 | 100 | 100 | 0.22 s | 0.22 s | 0.000 | 0 ms | 0.34 s | `body > main#main > section.page-head > h1#page-title` |
| pro | mobile | 100 | 100 | 100 | 100 | 0.79 s | 0.79 s | 0.000 | 27 ms | 1.26 s | `main#main > section.pro > div.pro__cols > p.lede` |
| pro | desktop | 100 | 100 | 100 | 100 | 0.22 s | 0.22 s | 0.000 | 0 ms | 0.30 s | `body > main#main > section.pro > h1#page-title` |
| careers | mobile | 100 | 100 | 100 | 100 | 0.81 s | 0.81 s | 0.000 | 4 ms | 1.08 s | `main#main > section.careers > div.careers__cols > p.lede` |
| careers | desktop | 100 | 100 | 100 | 100 | 0.22 s | 0.22 s | 0.000 | 0 ms | 0.33 s | `body > main#main > section.careers > h1#page-title` |

**INP** (mobile timespan on the home page: open and close the menu, open a photo in the lightbox, next photo, close, sound on and off): 91 ms.
A navigation run cannot measure INP; TBT above is its lab stand-in.

Audits scoring under 90:
- home mobile: speed-index, network-dependency-tree-insight, unused-javascript, mainthread-work-breakdown
- home desktop: largest-contentful-paint, lcp-discovery-insight, network-dependency-tree-insight, unused-javascript
- products mobile: network-dependency-tree-insight, unused-javascript
- products desktop: image-delivery-insight, network-dependency-tree-insight, unused-javascript
- pro mobile: network-dependency-tree-insight, unused-javascript
- pro desktop: network-dependency-tree-insight, unused-javascript
- careers mobile: network-dependency-tree-insight, unused-javascript
- careers desktop: network-dependency-tree-insight, unused-javascript
