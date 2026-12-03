/*
  StreetLight Bar & Grill: site content
  ------------------------------------------------------------------
  This is the one file to edit when the menu, prices, specials, hours or
  contact details change. The page reads everything from here.

  The phone number, map link and Instagram are StreetLight's own. Everything
  else (emails, dishes, prices and events) is SAMPLE content
  written for the design. Replace it before the site goes live.
*/
window.SITE = {
  name: "StreetLight Bar & Grill",

  // Opening hours are always worked out in the restaurant's own time zone,
  // so a visitor abroad still sees the right "Open now" message.
  timeZone: "America/Jamaica",

  contact: {
    street: "",               // e.g. "12 Main Street". Leave empty to show the map pin only.
    area: "",                 // e.g. "Kingston 10"
    country: "Jamaica",
    mapsUrl: "https://maps.app.goo.gl/tMXCCMd1xwTPrwyx8", // the Google Maps share link: opens the exact spot
    mapsQuery: "StreetLight Bar & Grill, Jamaica",       // used only if there is no mapsUrl
    phone: "+18763374170",
    phoneDisplay: "(876) 337-4170",
    whatsapp: "18763374170", // digits only, with country code
    email: "hello@streetlightja.com",
    eventsEmail: "events@streetlightja.com",
    parking: "",
    social: [
      { label: "Instagram", url: "https://www.instagram.com/streetlightbarandgrill" }
    ]
  },

  // Christmas. "auto" shows the festive look from 1 December to 6 January;
  // "on" and "off" force it. Dates show as cards in the Christmas section.
  festive: {
    mode: "auto",
    title: "Christmas at StreetLight.",
    text: "Sorrel-glazed ham, rum-soaked Christmas cake and the Sorrel Spritz are on until the New Year. Bring the office, the family or the whole crew.",
    dates: [
      { date: "2026-12-24", title: "Christmas Eve", text: "Grand Market night, with a DJ on the terrace until late." },
      { date: "2026-12-25", title: "Christmas Day", text: "Closed, so the team can be with their families." },
      { date: "2026-12-26", title: "Boxing Day", text: "Open from noon. Ham, sorrel and football on the big screen." },
      { date: "2026-12-31", title: "Old Year’s Night", text: "Countdown on the terrace. Tables go fast, so book early." }
    ]
  },

  // 0 = Sunday, 1 = Monday ... 6 = Saturday. 24-hour times.
  // A closing time earlier than the opening time means after midnight.
  hours: [
    { open: "13:00", close: "23:00", kitchen: "22:00" }, // Sunday
    { open: "12:00", close: "00:00", kitchen: "23:00" }, // Monday
    { open: "12:00", close: "00:00", kitchen: "23:00" }, // Tuesday
    { open: "12:00", close: "00:00", kitchen: "23:00" }, // Wednesday
    { open: "12:00", close: "00:00", kitchen: "23:00" }, // Thursday
    { open: "12:00", close: "02:00", kitchen: "01:00" }, // Friday
    { open: "12:00", close: "02:00", kitchen: "01:00" }  // Saturday
  ],

  // One-off days the restaurant is closed. Bookings are refused on these dates.
  closedDates: [
    { date: "2026-12-25", note: "Christmas Day" }
  ],

  // A thin announcement bar across the top of the site. Leave text empty to hide it.
  // "until" (YYYY-MM-DD) hides it automatically after that date.
  notice: {
    text: "Closed Christmas Day. Open again from noon on Boxing Day.",
    until: "2026-12-26"
  },

  booking: {
    // Paste a form endpoint here (Formspree, Getform, your own server) to
    // receive bookings by email. Left empty, the form opens WhatsApp with
    // the booking already written out, which works with no setup at all.
    endpoint: "",
    slotMinutes: 30,
    lastSlot: "22:00",
    maxGuests: 10,
    daysAhead: 60
  },

  newsletter: {
    // Same idea: add an endpoint (Mailchimp, Buttondown, Formspree...) to
    // collect sign-ups. Left empty, it opens an email to you instead.
    endpoint: ""
  },

  // Specials for each night. 0 = Sunday ... 6 = Saturday.
  // photo: a dish photo in assets/img, saved as <photo>-800.webp and <photo>-1600.webp
  week: [
    {
      dish: "Sunday oxtail",
      photo: "oxtail",
      desc: "Oxtail braised overnight with butter beans, allspice and thyme. Rice and peas, fried sweet plantain.",
      price: 3900,
      night: "Acoustic sets on the terrace from 5pm"
    },
    {
      dish: "Ribeye night",
      photo: "ribeye",
      desc: "Twelve ounces of 28-day dry-aged ribeye, hand-cut fries, bone marrow butter and a glass of house red.",
      price: 6500,
      night: "Quiz from 8pm, teams of up to six"
    },
    {
      dish: "Wings and Stripes",
      photo: "wings",
      desc: "A dozen pimento-smoked jerk wings with tamarind glaze, and a bucket of five ice-cold Red Stripe.",
      price: 5200,
      night: "Two-for-one rum sours all night"
    },
    {
      dish: "Lobster night",
      photo: "lobster",
      desc: "Grilled spiny lobster tail with garlic and pepper butter and roast breadfruit.",
      price: 5900,
      night: "Vinyl at the bar from 8pm",
      // Jamaica's lobster season runs 1 July to 31 March.
      season: [7, 8, 9, 10, 11, 12, 1, 2, 3],
      offSeason: {
        dish: "Jumbo shrimp night",
        desc: "Half a kilo of jumbo shrimp off the grill with garlic and pepper butter and roast breadfruit. Lobster is back in July.",
        price: 4900,
        photo: "shrimp"
      }
    },
    {
      dish: "Pork belly and jazz",
      photo: "pork-belly",
      desc: "Pork belly smoked low over pimento wood for six hours, sorrel glaze, pineapple chutney.",
      price: 3800,
      night: "Live jazz trio from 8pm"
    },
    {
      dish: "Escovitch Friday",
      photo: "snapper",
      desc: "Whole red snapper, fried or grilled, under pickled scotch bonnet, carrot and onion. Served with bammy.",
      price: 4900,
      night: "DJ on the terrace from 10pm"
    },
    {
      dish: "Mixed grill for two",
      photo: "mixed-grill",
      desc: "Dry-aged ribeye, half a jerk chicken and smoked pork belly, with two sides and two house sauces.",
      price: 9800,
      night: "DJ on the terrace from 10pm"
    }
  ],

  goldenHour: {
    days: [1, 2, 3, 4, 5],
    time: "5 to 7pm",
    text: "Monday to Friday. Rum pours and Red Stripe at half price, and jerk wings for 1,500."
  },

  // tags: V vegetarian, VG vegan, GF gluten-free, H hot (scotch bonnet)
  // fav: true marks a house favourite
  menu: [
    {
      id: "start",
      title: "To start",
      items: [
        { name: "Pepper shrimp", desc: "Shell-on shrimp tossed hot with scotch bonnet, garlic and lime, Middle Quarters style.", price: 2400, tags: ["GF", "H"], fav: true },
        { name: "Saltfish fritters", desc: "Crisp and light, with ackee aioli and pickled red onion.", price: 1800 },
        { name: "Jerk wings", desc: "Half a dozen, smoked over pimento, tamarind glaze, cool cucumber.", price: 2200, tags: ["H"] },
        { name: "Yellowfin crudo", desc: "Escovitch dressing, shaved chocho, pickled pepper.", price: 2600, tags: ["GF"] },
        { name: "Callaloo soup", desc: "Callaloo and coconut, crab meat, toasted coco bread crumbs.", price: 1600 },
        { name: "Grilled street corn", desc: "Charred in the husk, coconut crema, pepper salt, lime.", price: 1200, tags: ["V", "GF"] }
      ]
    },
    {
      id: "grill",
      title: "The grill",
      note: "Over pimento wood and lump charcoal. Steaks are rested before they reach you.",
      items: [
        { name: "Dry-aged ribeye, 12oz", desc: "Aged 28 days. Bone marrow butter, watercress.", price: 7800, tags: ["GF"], fav: true },
        { name: "Smoked pork belly", desc: "Six hours over pimento, pineapple chutney, pickled scotch bonnet.", price: 4200, tags: ["GF", "H"] },
        { name: "Half jerk chicken", desc: "Marinated overnight, smoked slow. Festival and house slaw.", price: 3400, tags: ["H"], fav: true },
        { name: "Snapper fillet", desc: "Lemongrass, thyme and lime butter, charred pak choi.", price: 4600, tags: ["GF"] },
        { name: "Spiny lobster tail", desc: "Garlic and pepper butter.", price: 6900, tags: ["GF"], season: [7, 8, 9, 10, 11, 12, 1, 2, 3], offSeasonNote: "Back in July" },
        { name: "Charred cabbage steak", desc: "Pumpkin purée, pepper butter, toasted pumpkin seeds.", price: 2400, tags: ["V", "GF"] }
      ]
    },
    {
      id: "plates",
      title: "Plates and handhelds",
      items: [
        { name: "The StreetLight burger", desc: "Two smashed patties, aged cheddar, pepper jelly and pickles on a toasted coco bread bun.", price: 2900, fav: true },
        { name: "Braised oxtail", desc: "Butter beans, allspice and thyme, rice and peas.", price: 4600, tags: ["GF"] },
        { name: "Curry goat", desc: "Bone-in and slow-cooked, with roti on the side.", price: 3800, tags: ["H"] },
        { name: "Jerk pork tacos", desc: "Three corn tortillas, pineapple salsa, lime crema.", price: 2600, tags: ["GF"] },
        { name: "Ital stew", desc: "Pumpkin, chocho and red peas in coconut milk, brown rice.", price: 2200, tags: ["VG", "GF"] },
        { name: "Sorrel-glazed ham", desc: "Bone-in ham, sorrel and pimento glaze, roast pumpkin, rice and peas.", price: 4200, tags: ["GF"], season: [12] }
      ]
    },
    {
      id: "sides",
      title: "Sides",
      items: [
        { name: "Rice and peas", price: 700, tags: ["VG", "GF"] },
        { name: "Festival", price: 600, tags: ["V"] },
        { name: "Fried sweet plantain", price: 650, tags: ["VG", "GF"] },
        { name: "Hand-cut fries, jerk salt", price: 800, tags: ["VG"] },
        { name: "Roast breadfruit, salted butter", price: 750, tags: ["V", "GF"] },
        { name: "Macaroni pie", price: 900, tags: ["V"] },
        { name: "House slaw", price: 500, tags: ["V", "GF"] }
      ]
    },
    {
      id: "sweets",
      title: "Sweets",
      items: [
        { name: "Rum and raisin bread pudding", desc: "Served warm with Appleton caramel and vanilla ice cream.", price: 1400, tags: ["V"], fav: true },
        { name: "Coconut toto", desc: "Spiced coconut cake, brown butter, lime cream.", price: 1200, tags: ["V"] },
        { name: "Grilled pineapple", desc: "Rum syrup, lime zest, coconut sorbet.", price: 1100, tags: ["VG", "GF"] },
        { name: "Blue Mountain affogato", desc: "Vanilla ice cream under a shot of Blue Mountain espresso.", price: 1300, tags: ["V", "GF"] },
        { name: "Christmas cake", desc: "Dark fruit cake soaked in red label wine and overproof rum, with rum cream.", price: 1300, tags: ["V"], season: [12, 1] }
      ]
    }
  ],

  bar: {
    cocktails: [
      { name: "Lamplighter", desc: "Aged rum, falernum, orange bitters, a breath of smoked pimento.", price: 1800, fav: true },
      { name: "Sodium", desc: "Mezcal, passion fruit, scotch bonnet tincture, honey, lime.", price: 1900 },
      { name: "Kingston Old Fashioned", desc: "Appleton Estate 12, demerara, Angostura, orange oil.", price: 2100 },
      { name: "Night Shift", desc: "Blue Mountain espresso, rum, coffee liqueur, a pinch of salt.", price: 1900 },
      { name: "Sorrel Spritz", desc: "House sorrel, ginger, sparkling wine, soda. December and January.", price: 1700, season: [12, 1] },
      { name: "Wray and Ting", desc: "The classic. Overproof and grapefruit soda over plenty of ice.", price: 1000 },
      { name: "Curbside", desc: "No alcohol. Sorrel, ginger, lime and soda.", price: 900 }
    ],
    rum: [
      { name: "Appleton Estate Signature", price: 700 },
      { name: "Appleton Estate 12 Rare Casks", price: 1300 },
      { name: "Hampden Estate 8", price: 1600 },
      { name: "Worthy Park Single Estate Reserve", price: 1400 },
      { name: "Wray and Nephew Overproof", price: 600 }
    ],
    more: [
      { name: "Red Stripe", price: 650 },
      { name: "Dragon Stout", price: 750 },
      { name: "Wine by the glass", price: 1400, from: true },
      { name: "Rum flight, three pours", price: 3200 }
    ]
  }
};
