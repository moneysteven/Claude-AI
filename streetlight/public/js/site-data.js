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
  // The menu from the StreetLight flyer. Prices are not set yet, so none show on the
  // website; add them in the dashboard under Menu.
  menu: [
    {
      id: "mains",
      title: "Mains",
      items: [
        { name: "Pot roast pork", desc: "", price: 0 },
        { name: "Curry goat", desc: "", price: 0 },
        { name: "Fry chicken", desc: "", price: 0 },
        { name: "Goat head and belly", desc: "", price: 0 },
        { name: "Brown stew fish", desc: "", price: 0 },
        { name: "Pasta", desc: "Shrimp and chicken.", price: 0 },
        { name: "Fry fish", desc: "", price: 0 },
        { name: "Conch", desc: "Steamed or curried.", price: 0 },
        { name: "Stew beef", desc: "", price: 0 },
        { name: "Curry crab and lobster", desc: "", price: 0 }
      ]
    },
    {
      id: "sides",
      title: "Sides",
      items: [
        { name: "Mashed potato", desc: "", price: 0 },
        { name: "White rice", desc: "", price: 0 },
        { name: "Rice and peas", desc: "", price: 0 },
        { name: "Roti", desc: "", price: 0 },
        { name: "Bammy", desc: "", price: 0 }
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
