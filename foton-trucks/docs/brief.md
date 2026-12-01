# Build a modern Foton heavy-truck sales website

You are Claude Code. Build a complete, production-ready, modern, premium, mobile-first static/JAMstack website that sells FOTON big trucks and takes payments online (a reservation deposit or the full amount). I will paste this into you with an `images/` folder of official product photos. Use only the verified truck data in this prompt. Do not invent specifications, prices, contact details, or dealer claims.

## Authorisation (show this plainly, do not hide it)

ATL Automotive Group is the Regional Master Dealer for Foton in Jamaica and several Caribbean territories, and sells Foton light commercial and passenger vehicles. Key Motors Ltd, 29 Hagley Park Road, Kingston 10, is the local Jamaican dealer for Foton medium- and heavy-duty commercial vehicles (source: ATL Automotive, June 2024).

Publishing Foton’s name, logo or official product images to sell trucks needs written dealer authorisation from Foton and/or those authorised Jamaica distributors. Until that authorisation is in hand, keep a clear, short notice on the site (header or footer is fine) that this is an independent sales site, not the official Foton or Key Motors storefront, and that brand use is subject to authorisation. Do not present the business as “the official Foton dealer” unless the owner later confirms that in the config file.

## Business details — do not invent them

Put every business identity field in one config file (for example `src/data/site.config.ts` or `config/site.json`). Leave the values as empty strings with clear comments so the owner can fill them in. Never invent a company name, phone, email, WhatsApp number, address, logo, or social link.

Required fields (all empty until the owner fills them):

- `businessName`
- `tradingName` (if different)
- `tagline`
- `phone`
- `whatsappNumber` (international format, digits only, used by the WhatsApp button)
- `email`
- `addressLine1`, `addressLine2`, `city`, `parish`, `country` (default country label: Jamaica)
- `logoPath` (path to the owner’s own logo file; do not pretend the Foton logo is the company logo)
- `fotonLogoPath` (optional; `images/foton-logo.webp` may be used only as a manufacturer mark, with the authorisation notice)
- `hoursText`
- `currencyPrimary` (default `"JMD"`)
- `currencySecondary` (default `"USD"`)
- `paymentProvider` (`"fygaro"` default, or `"stripe"`)
- `fygaroPaymentLinkBase` or button/account public IDs (empty)
- `stripePublicKey` and checkout mode notes (empty)
- `reservationDepositDefaultJmd` / `reservationDepositDefaultUsd` (empty = show Price on request)
- `legalEntityName`, `legalAddress` (for terms/privacy placeholders)

## Stack and quality bar

- Modern static/JAMstack (Vite + vanilla HTML/CSS/JS, or Astro, or similar). No heavy CMS. Keep it fast.
- Mobile-first, premium commercial-vehicle look: dark steel, clean typography, large product photography, generous whitespace. This is a truck sales floor, not a toy shop.
- Works well on a phone in Jamaica (WhatsApp-first contact, fast images, readable typography).
- Semantic HTML, accessible forms and buttons, visible focus states, alt text on every image, colour contrast that meets WCAG AA.
- SEO: unique title and meta description per page, Open Graph tags, JSON-LD Product / Vehicle / Organization (Organization name comes from config; if the business name is still blank, omit the Organization name rather than inventing one), sitemap, robots.txt, clean URLs.
- Fast loading: responsive images, lazy-load below-the-fold galleries, no unused libraries.
- All copy in clear English. You may show prices in JMD first with USD as a secondary figure when a price exists.

## Pages and features to build

1. **Home**
   - Strong hero (use `auman-galaxy-6x4-highway-trailer.jpg` or `auman-r-bj4269.webp` / `auman-gtl-8x4-dump-truck-green-front.webp`). Headline about selling Foton heavy trucks in Jamaica. CTA: Browse trucks, and Request a quote.
   - Category tiles: Tippers, Refrigerated, Tractor Heads, Cargo, Mixers.
   - Featured models (a tipper, a tractor, the refrigerated trucks).
   - Short “How buying works” (choose a truck, request a quote or reserve with a deposit, pay online, we confirm).
   - WhatsApp button and quote CTA.
   - Authorisation notice.

2. **Inventory / catalogue**
   - Filter by category (Tippers, Refrigerated, Tractor Heads, Cargo, Mixers).
   - Cards with official photo, name, one-line key spec, and price (or **Price on request** if blank).
   - The Aumark S refrigerated model must be visually labelled as light/medium, not mixed in as a heavy tipper or tractor.

3. **Model detail pages** (one per truck in the JSON)
   - Gallery using only the image filenames listed for that model in the JSON. If `images` is empty, use a dignified placeholder and the model name — never a photo from a different model.
   - Spec table built only from the published `specs` object. If a field is missing, omit the row. Never estimate.
   - Source line: “Specifications as published by [source], and may vary by market.”
   - Price block from config (JMD and USD). If blank, show **Price on request**.
   - Actions: Request a quote, Reserve with a deposit, Pay in full (if a price is set), WhatsApp about this truck, Compare.
   - Follow each model’s `image_notes` exactly.

4. **Compare**
   - Let a visitor pick 2–3 listed trucks and compare the published spec fields side by side. Do not invent a “winner.”

5. **Finance / quote request**
   - Form: name, phone, email, WhatsApp, company (optional), model of interest (dropdown of the 11 trucks), intended use, preferred contact, message, whether they want a reservation deposit or a full quote.
   - Submit should work without a backend if needed (for example Formspree / a mailto fallback / a config-driven endpoint). Also offer a WhatsApp pre-filled message.
   - Do not ask for card numbers on this form.

6. **Checkout — reservation deposit or full payment**
   - Provider-agnostic checkout with a single config switch: `paymentProvider: "fygaro"` (default) or `"stripe"`.
   - **Never store card data on this site.** No card number fields on our pages.
   - Default: **Fygaro** (Jamaica-friendly hosted payment). Send the buyer to a Fygaro hosted payment link or payment button. The link/button IDs and amounts come from config. Document in a short `PAYMENTS.md` how the owner creates a Fygaro payment link for a deposit or a full balance and pastes the URL or public button id into the config.
   - Optional: **Stripe** Checkout (hosted) when the switch is set to stripe and a public key / price id is present.
   - If prices and deposit amounts are blank, do not start a charge. Show Price on request and push the visitor to the quote form or WhatsApp.
   - After a successful return URL, show a thank-you page and tell them a member of the team will confirm the reservation. Do not promise a delivery date.

7. **WhatsApp**
   - Persistent floating button on mobile and desktop. If `whatsappNumber` is empty, hide the button (do not invent a number).
   - Pre-fill a short message that includes the truck name when used from a model page.

8. **Legal placeholders** (flag every one for legal review)
   - Terms of sale
   - Privacy policy
   - Refund / cancellation / deposit policy
   - Each page must start with a visible note: “Placeholder for legal review — have a Jamaican attorney review before the site goes live.”
   - Cover, in plain language, that deposits, refunds, delivery, import duties, and warranty follow the sales contract; official Foton new-vehicle warranty terms vary by market and must be confirmed in writing.

9. **Utilities**
   - 404 page, cookie-light footer, sitemap, robots.txt.

## Prices

Foton does not publish retail prices for these trucks. Store every selling price and deposit in one editable data/config file, in both JMD and USD, one record per truck id:

```json
{
  "id": "auman-gtl-8x4-dump",
  "price_jmd": "",
  "price_usd": "",
  "deposit_jmd": "",
  "deposit_usd": ""
}
```

If a value is blank, the UI must show **Price on request**. Never hard-code a guessed price.

## Images

All official photos are in the `images/` folder that accompanies this prompt. Use them by filename only, as listed on each model in the JSON below. Read `credits.md` and obey every image note.

Do not use:

- `foton-job-ready-tipper.webp` on any heavy tipper page (it is a light Aumark S tipper).
- `auman-job-ready-refrigerated-chiller.webp` or `auman-job-ready-refrigerated-fridgeT.webp` on the Auman D BJ1186 page (those are Aumark S).
- Galaxy photos on the EST-A page.
- The 6056 photo as if it were the 3546 or the mixer.
- `auman-galaxy-fotonintl-gallery.jpg` as a single-model hero (it is a mixed lineup including vans and buses).

Optional brand/lifestyle images (not tied to a single card): `auman-galaxus-6x4-brochure-cover.jpg`, `auman-r-fotonintl-main.png`, `auman-d-series.png`, `auman-galaxy-fotonintl-gallery.jpg` (brand page only).

The Foton wordmark `foton-logo.webp` is small. You may also crop a cleaner manufacturer mark from an official brochure still, and keep it as a manufacturer badge, not as the selling company’s logo.

## Data

Copy the JSON block at the end of this prompt into `src/data/trucks.json` (or equivalent) and drive the whole site from it plus the config file. Do not add models, and do not fill empty spec fields.

## What “done” looks like

- A local dev command and a static build command.
- A short README: how to fill the config, how to set prices, how to set Fygaro or Stripe, how to replace the logo, and the authorisation reminder.
- `PAYMENTS.md` for the payment switch.
- All 11 model pages, catalogue filters, compare, quote form, checkout paths, WhatsApp, legal placeholders, SEO, and accessibility basics.
- No invented specs, prices, phone numbers, or “official dealer” claims.

Build the complete site now.

---

## Verified truck data (copy into the project as `trucks.json`)

{
  "currency_note": "Foton does not publish retail prices for these models. Leave price_jmd, price_usd, deposit_jmd and deposit_usd blank in config so the site shows Price on request until the owner fills them in.",
  "trucks": [
    {
      "id": "auman-gtl-8x4-dump",
      "name": "FOTON Auman GTL 8×4 Dump Truck",
      "category": "Tippers",
      "summary": "8×4 heavy dump truck with a Cummins X12EVID470 (470 ps) and a published 49,370 kg payload.",
      "source_url": "https://fotonintl.com/product/foton-auman-gtl-8x4-dump-truck-green/",
      "source_label": "Foton International product page (brands itself as a Foton Global official website). Use only the structured specification table on this page; a later marketing paragraph on the same page lists conflicting figures (400 hp / 80,000 kg GVW / 30 CBM) and must not be mixed in.",
      "specs": {
        "cab": "GTL flat roof & standard floor",
        "drive_config": "8×4",
        "overall_dimensions_mm": "9460 × 2550 × 3650",
        "inner_cargo_dimensions_mm": "6500 × 2300 × 1630",
        "wheelbase_mm": "2100 + 2750 + 1400",
        "gvw_gcw_kg": "65000 (published as Maximum GVW/GCW)",
        "curb_weight_kg": "15500",
        "payload_kg": "49370",
        "seats": "2",
        "engine": "Cummins X12EVID470",
        "emission_standard": "EURO VI",
        "displacement_l": "11.8",
        "power": "470 ps",
        "max_torque": "2300 N·m / 1000–1400 rpm",
        "transmission": "12TX2421TD, PTO + retarder",
        "rear_axle": "16 t / ratio 4.76",
        "frame_mm": "225/320 × 80 × (8+7)",
        "suspension": "Front: 10 leaf springs; Rear: 12 leaf springs",
        "tyres": "385/65R22.5 + 315/80R22.5",
        "min_ground_clearance_mm": "310",
        "max_speed_kmh": "74",
        "max_gradability_percent": "37",
        "dump_body": "Material NM450; bottom thickness 10 mm; side thickness 8 mm; front lift; HYVA 157 cylinder"
      },
      "images": [
        "auman-gtl-8x4-dump-truck-green-front.webp",
        "auman-gtl-8x4-dump-truck-green-angle.webp"
      ],
      "image_notes": "Official photos from the GTL 8×4 Dump Truck product page. The cab in the photos is badged AUMAN C; use them only for this product page, and do not retitle the model as Auman C."
    },
    {
      "id": "auman-6056-8x4-tolva",
      "name": "FOTON Auman 6056 8×4 Tolva E6",
      "category": "Tippers",
      "summary": "8×4 Euro 6 tipper with a Cummins X13EVID560 (552 hp, 2,600 Nm) and 42,350 kg published payload.",
      "source_url": "https://foton.cl/modelos/detail?model=auman-6056-8x4-tolva-e6",
      "source_label": "Official Foton Chile (Andes Motor) product page. Foton Chile is the official national site of CIDEF / Andes Motor, the Foton market listed on fotonmotor.com’s country selector.",
      "specs": {
        "drive_config": "8×4",
        "engine": "Cummins X13EVID560",
        "power": "552 HP",
        "max_torque": "2,600 Nm",
        "emission_standard": "Euro 6",
        "fuel": "Diesel",
        "payload_kg": "42350"
      },
      "images": [
        "auman-6056-8x4-tolva-e6.webp"
      ],
      "image_notes": "Official card image from the Auman 6056 page on foton.cl. The truck in the photo is marked 5056 on the bumper; do not rename the model. No other body or chassis dimensions were published on the page at the time of research."
    },
    {
      "id": "auman-3546-6x4-tolva-16",
      "name": "FOTON Auman 3546 6×4 AMT E6 Tolva 16 m³",
      "category": "Tippers",
      "summary": "6×4 automated tipper with a 16 m³ dump body and a Cummins X12NS6B440 (435 hp), Euro 6.",
      "source_url": "https://foton.cl/modelos?categoria=pesados",
      "source_label": "Official Foton Chile model catalogue (Pesados). The dedicated detail page returned an error at the time of research, so only catalogue-published fields are included. Do not mix in older Euro 5 / 460 hp figures from other 3546 pages.",
      "specs": {
        "drive_config": "6×4",
        "transmission": "AMT",
        "emission_standard": "Euro 6",
        "engine": "Cummins X12NS6B440",
        "power": "435 HP",
        "body_capacity": "16 m³ dump body (tolva)"
      },
      "images": [],
      "image_notes": "No unique official photo was captured for this exact E6 16 m³ listing. Do not reuse the 6056 or Aumark light-tipper photos on this model."
    },
    {
      "id": "auman-3640-8x4-mixer-8",
      "name": "FOTON Auman 3640 8×4 Mixer 8 m³ E6",
      "category": "Mixers",
      "summary": "8×4 concrete mixer with an 8 m³ drum and a Cummins X11EVID400 (394 hp), Euro 6.",
      "source_url": "https://foton.cl/modelos?categoria=pesados",
      "source_label": "Official Foton Chile model catalogue (Pesados). The dedicated detail page returned an error at the time of research, so only catalogue-published fields are included.",
      "specs": {
        "drive_config": "8×4",
        "emission_standard": "Euro 6",
        "engine": "Cummins X11EVID400",
        "power": "394 HP",
        "body_capacity": "8 m³ mixer drum"
      },
      "images": [],
      "image_notes": "No official mixer product photo was obtained. Use a typographic placeholder or a neutral chassis graphic, never a dump-truck photo labelled as a mixer."
    },
    {
      "id": "auman-r-bj4269",
      "name": "FOTON Auman R BJ4269 6×4 Tractor",
      "category": "Tractor Heads",
      "summary": "6×4 tractor head with a Cummins X13 EVID560 (417 kW / 560 hp class), ZF TraXon 12-speed AMT, 26,000 kg GVM and 75,000 kg GCM.",
      "source_url": "https://foton.co.nz/new-trucks/auman-r/auman-r-bj4269",
      "source_label": "Official Foton New Zealand product page.",
      "specs": {
        "drive_config": "6×4 Tractor",
        "gvm_kg": "26000",
        "gcm_kg": "75000",
        "kerb_weight_kg": "9090",
        "wheelbase_mm": "3975 (3300 + 1350)",
        "overall_dimensions_mm": "7135 × 2550 × 3950",
        "engine": "Cummins X13 EVID560",
        "fuel": "Diesel",
        "displacement_cc": "12900",
        "cylinders": "6 in-line with turbo intercooler",
        "power": "417 kW @ 1600 rpm (page also describes the engine as Cummins X13 560 hp)",
        "max_torque": "2600 Nm @ 1000–1400 rpm",
        "emission_standard": "Euro 6e",
        "transmission": "ZF TraXon 12TX2621TD 12-speed AMT + Intarder",
        "fuel_tank": "680 L aluminium alloy",
        "cab": "High-roof sleeper cab, ECE R-29 certified; 2 seats; 2 bunks",
        "brakes": "Air; ventilated disc front and rear; ABS, ASR, HAS, ESC, EBS, EPB, AEBS",
        "front_axle_max_capacity_kg": "7200",
        "rear_axle_max_capacity_kg": "26000",
        "rear_axle_ratio": "3.364 : 1",
        "tyres": "275/70 R22.5",
        "electrics": "24V",
        "warranty_as_published": "5 years / 500,000 km (T&Cs apply)"
      },
      "images": [
        "auman-r-bj4269.webp",
        "auman-r-bj4269-hero.webp"
      ],
      "image_notes": "Official Foton New Zealand product photography."
    },
    {
      "id": "auman-galaxy-6x4",
      "name": "FOTON Auman Galaxy 6×4 Tractor",
      "category": "Tractor Heads",
      "summary": "Flagship 6×4 tractor with a Cummins X13EVID560 (552 hp), ZF Traxon 12-speed AMT, 75,000 kg combined weight and 65,500 kg published towing capacity.",
      "source_url": "https://foton.mx/producto/auman-r/galaxy",
      "brochure_urls": [
        "https://files.foton.mx/v2/docs/product/brochure/Presentacion_Galaxy.pdf",
        "https://files.foton.mx/v2/docs/product/Catalog/GALAXY/GALAXY_EURO_VI_CATALOGO.pdf"
      ],
      "source_label": "Official Foton Mexico product page plus the official 2026 Galaxy Euro VI technical sheet in FOTON Mexico’s product brochure (files.foton.mx).",
      "specs": {
        "drive_config": "6×4",
        "engine": "Cummins X13EVID560 diesel",
        "displacement_cc": "12900",
        "power": "552 hp @ 1,800 rpm",
        "max_torque": "1,920 lb-pie @ 1,000–1,400 rpm",
        "emission_standard": "Euro VI DOC+DPF+SCR+ASC",
        "transmission": "ZF Traxon 12TX2621-TD automated, 12 forward speeds, direct (DD), 1st 16.69 / 12th 1.0",
        "clutch": "Single dry damped disc, 430 mm, servo-assisted",
        "combined_gross_weight_kg": "75000 (Peso Bruto Combinado)",
        "vehicle_weight_kg": "9500 (Peso Vehicular)",
        "towing_capacity_kg": "65500 (Capacidad de arrastre)",
        "fuel_tank": "850 L + 350 L",
        "def_tank": "105 L",
        "seats": "2",
        "front_axle_capacity_kg": "7000",
        "rear_axle_capacity_kg": "26000",
        "rear_suspension": "Air suspension (8 bags) with stabiliser bar",
        "final_drive_ratios": "2.714 | 3.083 | 3.364 | 3.730",
        "tyres": "295/80 R22.5-152/149M, 11 including spare, rims 22.5” × 9.0”",
        "wheelbase_mm": "3975",
        "overall_length_mm": "7115",
        "overall_width_mm": "2525",
        "overall_height_mm": "3950",
        "turning_radius_mm": "13880",
        "electrics": "24V; alternator 28V-110A; batteries 240 Ah (2 pc)"
      },
      "images": [
        "auman-galaxy-6x4-catalog-hero.jpg",
        "auman-galaxy-6x4-highway-trailer.jpg",
        "auman-galaxy-6x4-head-on-road.jpg",
        "auman-galaxy-6x4-studio-angles.jpg",
        "auman-galaxy-cabin-interior.jpg"
      ],
      "image_notes": "Stills extracted from official Foton Mexico Galaxy brochures. Some frames include brochure text, a QR code or a trailer; crop or use as lifestyle/hero art, but do not invent a trailer as a separate product."
    },
    {
      "id": "auman-est-a-6x4",
      "name": "FOTON Auman EST-A 6×4 Tractor",
      "category": "Tractor Heads",
      "summary": "6×4 tractor with a Cummins X13Ns5-560 (560 hp), ZF Traxon 12-speed AMT and Euro V emissions.",
      "source_url": "https://foton.mx/producto/auman-r/est-a",
      "brochure_urls": [
        "https://files.foton.mx/FT/heavy_tractor/estA/FICHA_T%C3%89CNICA_FOTON_AUMAN_EST-A_6X4_D_X13.pdf"
      ],
      "source_label": "Official Foton Mexico EST-A product page and the official October 2024 technical sheet FOTON EST-A (6X4)D.",
      "specs": {
        "drive_config": "6×4",
        "engine": "Cummins X13Ns5-560 diesel",
        "displacement_cc": "12900",
        "power": "560 hp @ 1,800 rpm",
        "max_torque": "1,920 lb-pie @ 1,000 rpm",
        "emission_standard": "Euro V, SCR",
        "transmission": "ZF Traxon 12TX2621-TD automated, 12 forward speeds, direct (DD), 1st 16.69 / 12th 1.00",
        "clutch": "Single dry damped disc, 430 mm, servo-assisted",
        "fuel_tank": "700 L",
        "def_tank": "65 L",
        "seats": "2",
        "front_axle_capacity_kg": "7100",
        "rear_axle_capacity_kg": "25200",
        "rear_suspension": "ZF57k Airtrack air suspension, V-link, 8 bags",
        "final_drive_ratios": "3.42 / 3.730",
        "tyres": "295/80R 22.5-152/148L, 11 including spare, rims 22.5\" × 8.25\"",
        "turning_radius_mm": "13880",
        "gradability": "39.5 / 44.3%",
        "max_speed": "85 / 80 km/h @ 1,500 rpm",
        "intarder": "ZF Intarder included on this sheet",
        "electrics": "24V; alternator 28V-90A; batteries 180 Ah (2 pc)"
      },
      "images": [],
      "image_notes": "No unique official EST-A photograph was obtained. Do not use Galaxy or Galaxus photos on this model page."
    },
    {
      "id": "auman-r-460-amt-6x4",
      "name": "FOTON Auman R 460 AMT 6×4 Tractor",
      "category": "Tractor Heads",
      "summary": "Right-hand-drive 6×4 tractor with a Cummins ISGe3-460 (460 hp, 2,100 Nm), ZF TraXon 12-speed AMT and 56,000 kg GCM.",
      "source_url": "https://www.fotonmotor.co.za/trucks/auman-r",
      "brochure_urls": [
        "https://www.fotonmotor.co.za/brochure/auman-r.pdf"
      ],
      "source_label": "Official Foton Trucks South Africa Auman R page and the official Auman 460 6×4 AMT Tractor brochure.",
      "specs": {
        "drive_config": "6×4",
        "steering_wheel_position": "Right Hand",
        "manufacturer_gvm_kg": "33500",
        "manufacturer_gcm_kg": "56000",
        "permissible_gvm_kg": "25500",
        "permissible_gcm_kg": "56000",
        "front_axle_mass_kg": "7500",
        "rear_axle_mass_manufacturer_kg": "26000",
        "permissible_rear_axle_mass_kg": "18000",
        "tare_kg": "9100",
        "engine": "Cummins ISGe3-460",
        "engine_type": "Water-cooled 4-stroke diesel, intercooling, 6 cylinders",
        "displacement_cc": "11800",
        "power": "343 kW / 460 hp @ 1900 rpm",
        "max_torque": "2100 N·m @ 1000–1500 rpm",
        "transmission": "ZF TraXon 12TX2421TD, 12-speed AMT",
        "clutch": "Single-plate dry diaphragm, 430 mm",
        "overall_dimensions_mm": "6950 × 2490 × 3900",
        "wheelbase_mm": "3300 + 1350",
        "fuel_tank": "700 litres, right side, 1 tank",
        "tyres": "315/80R22.5 20PR radial",
        "brakes": "Disc front, drum rear; engine brake + ZF Intarder; ABS + ESC",
        "cab": "Forward tilt cab, 2 seats",
        "electrics": "24V; 2 × 12V-180Ah batteries",
        "permissible_road_speed_kmh": "80",
        "gradeability_percent": "25"
      },
      "images": [
        "auman-r-460-amt-6x4-tractor-hero.jpg"
      ],
      "image_notes": "Cover still from the official Foton South Africa Auman 460 6×4 AMT Tractor brochure."
    },
    {
      "id": "auman-c-heavy-duty",
      "name": "FOTON Auman C Heavy-Duty Commercial Truck",
      "category": "Cargo",
      "summary": "Heavy-duty commercial truck with a Cummins ISGe5-400 (400 hp, 1,900 N·m), 25,000 kg GVM and 49,000 kg GCW.",
      "source_url": "https://fotonintl.com/product/foton-auman-c-heavy-duty-commercial-truck/",
      "source_label": "Foton International product page (brands itself as a Foton Global official website).",
      "specs": {
        "engine": "Cummins ISGe5-400 / Foton Diesel",
        "power": "295 kW (400 HP) @ 1900 rpm",
        "max_torque": "1900 N·m @ 1000–1400 rpm",
        "displacement_l": "11.8",
        "emission_standard": "Euro V / EPA 10",
        "front_axle": "7.5 T reverse Elliot I-section",
        "rear_axle": "16 T single-reduction axle, air suspension",
        "wheelbase_mm": "3300 + 1400 (configurable)",
        "brakes": "Full air disc brakes, ABS + EBL + ASR",
        "overall_dimensions_mm": "7100 × 2490 × 2950",
        "kerb_weight_kg": "8800",
        "gvm_kg": "25000",
        "gcw_kg": "49000",
        "cab": "Spacious flat-floor cab with sleeper compartment",
        "transmission_option": "Automated manual transmission (AMT) option"
      },
      "images": [
        "auman-c-series.png",
        "auman-c-heavy-duty-truck.webp"
      ],
      "image_notes": "Official photos from the Auman C product page. Those photos show an orange 6×4 dump body, even though the written page positions the model as a heavy-duty commercial truck for container, bulk, tanker and logistics work. Caption them honestly as official Auman C product photography (dump-body example). Do not invent a separate Auman C dump SKU."
    },
    {
      "id": "auman-d-bj1186-refrigerated",
      "name": "FOTON Auman D BJ1186 Job Ready Refrigerated",
      "category": "Refrigerated",
      "summary": "17,995 kg GVM 4×2 rigid with a Cummins 6.7 L 310 hp engine and a Job Ready Thermo King refrigerated body (7.2 m internal length, 10,495 kg max payload).",
      "source_url": "https://foton.co.nz/new-trucks/auman-d/auman-d-bj1186",
      "related_urls": [
        "https://foton.co.nz/new-trucks/job-ready/refrigerated"
      ],
      "source_label": "Official Foton New Zealand Auman D BJ1186 page and the official Job Ready Refrigerated page.",
      "chassis_notes": "This is a medium-heavy rigid (not a light truck). The official Job Ready refrigerated body photos on the NZ site show the lighter Aumark S chiller, not this chassis. Use the BJ1186 cab-chassis photo for this model, and do not place Aumark S photos on this page.",
      "specs": {
        "drive_config": "4×2 Rigid",
        "gvm_kg": "17995",
        "gcm_kg": "32000",
        "wheelbase_mm": "5500",
        "engine": "Cummins ISD6.7 (also described on the same page as Cummins D6.7 / Cummins 6.7L)",
        "fuel": "Diesel",
        "displacement_cc": "6690",
        "cylinders": "6 in-line with turbo intercooler",
        "power": "231 kW (310 hp) @ 2300 rpm",
        "max_torque": "1200 Nm @ 1200–1500 rpm",
        "emission_standard": "Euro 6e",
        "transmission": "ZF 9AS157TO 9-speed AMT",
        "fuel_tank": "450 L aluminium alloy",
        "cab": "Rest cab, ECE R-29 certified; 3 seats; 1 single bed",
        "brakes": "Air; ventilated disc front and rear; ABS, ASR, ESC, EBS, EPB, AEBS",
        "front_axle_max_capacity_kg": "7200",
        "rear_axle_max_capacity_kg": "13000",
        "rear_axle_ratio": "4.875 : 1",
        "tyres": "275/70 R22.5",
        "electrics": "24V",
        "body_variant": "Job Ready Refrigerated (5500 mm wheelbase)",
        "reefer_unit": "Thermo King",
        "reefer_body_features": "Aluminium alloy floor; side protection plates; 3 rows of cargo tracks; double rear doors; double + single side door; stainless locking bars; retractable side steps; rear curtain wall; rearview camera; air deflector",
        "reefer_kerb_weight_kg": "7500",
        "reefer_max_payload_kg": "10495",
        "reefer_inner_length_mm": "7200",
        "reefer_inner_width_mm": "2300",
        "reefer_inner_height_mm": "2640",
        "tow_rating_kg": "3500"
      },
      "images": [
        "auman-d-bj1186.webp",
        "auman-d-bj1186-hero.webp"
      ],
      "image_notes": "Official NZ cab-chassis / hero photography for BJ1186. Do not use auman-job-ready-refrigerated-chiller.webp or fridgeT photos on this model; those show the lighter Aumark S."
    },
    {
      "id": "aumark-s-job-ready-refrigerated",
      "name": "FOTON Aumark S Job Ready Refrigerated",
      "category": "Refrigerated",
      "summary": "Light/medium refrigerated truck (Aumark S chassis) with a Cummins F3.8 engine, ZF 6-speed AMT and a Thermo King SV-400 body. Included because Foton’s published refrigerated models sit on light/medium chassis as well as the heavier BJ1186.",
      "chassis_class": "Light/medium — not a heavy-duty truck. Show this clearly on the site (for example a ‘Light & medium refrigerated’ label).",
      "source_url": "https://foton.co.nz/new-trucks/aumark-s/aumark-s-bj1078",
      "related_urls": [
        "https://foton.co.nz/new-trucks/job-ready/refrigerated",
        "https://www.fotonmotor.com/product/aumark/aumark-s.html"
      ],
      "source_label": "Official Foton New Zealand Aumark S BJ1078 and Job Ready Refrigerated pages. The corporate Aumark S page on fotonmotor.com confirms Cummins ISF/F 2.8/3.8 engines and a cold-chain body option, but the detailed figures below are from the NZ pages.",
      "specs": {
        "model_code": "Aumark S BJ1078 (Job Ready Chiller / Refrigerated)",
        "drive_config": "4×2 Rigid",
        "gvm_kg": "5995 (C1) or 8495 (C2)",
        "gcm_kg": "11995",
        "wheelbase_mm": "3360",
        "engine": "Cummins F3.8EVIE156",
        "fuel": "Diesel",
        "displacement_cc": "3802",
        "cylinders": "4 in-line with turbo intercooler",
        "power": "115 kW @ 2600 rpm",
        "max_torque": "550 Nm @ 1200–1900 rpm",
        "emission_standard": "Euro 6e",
        "transmission": "ZF 6AU558TO 6-speed AMT",
        "fuel_tank": "120 L aluminium alloy",
        "cab": "Wide cab, ECE R-29 certified; 3 seats",
        "brakes": "Air; disc front and rear; ABS, ASR, ESC, EBS, EPB, ABH, AEBS, FCW, LDWS",
        "tyres": "215/75 R17.5",
        "electrics": "24V",
        "body_variant": "Job Ready Refrigerated / Chiller",
        "reefer_unit": "Thermo King SV-400 (as shown on official Job Ready refrigerated photography and listed on the Job Ready Refrigerated page for Aumark S applications)"
      },
      "images": [
        "auman-job-ready-refrigerated-chiller.webp",
        "auman-job-ready-refrigerated-fridgeT.webp"
      ],
      "image_notes": "Official Foton NZ Job Ready refrigerated photography. The trucks in the photos are badged Aumark S with a Thermo King SV-400 unit. Use only on this light/medium refrigerated model."
    }
  ]
}
