/*
  StreetLight Bar & Grill: site content
  ------------------------------------------------------------------
  This is the one file to edit when the menu, prices, plates, hours or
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
    text: "Sorrel-glazed ham, rum-soaked Christmas cake and sorrel beer are on until the New Year. Bring the office, the family or the whole crew.",
    dates: [
      { date: "2026-12-24", title: "Christmas Eve", text: "Grand Market night, with a DJ on the terrace until midnight." },
      { date: "2026-12-25", title: "Christmas Day", text: "Closed, so the team can be with their families." },
      { date: "2026-12-26", title: "Boxing Day", text: "Closed as well. We’re back from noon on Sunday 27 December." },
      { date: "2026-12-31", title: "Old Year’s Night", text: "Countdown on the terrace. Tables go fast, so book early." }
    ]
  },

  // 0 = Sunday, 1 = Monday ... 6 = Saturday. 24-hour times.
  // A closing time earlier than the opening time means after midnight.
  // Noon until midnight, every day.
  hours: [
    { open: "12:00", close: "00:00", kitchen: "00:00" }, // Sunday
    { open: "12:00", close: "00:00", kitchen: "00:00" }, // Monday
    { open: "12:00", close: "00:00", kitchen: "00:00" }, // Tuesday
    { open: "12:00", close: "00:00", kitchen: "00:00" }, // Wednesday
    { open: "12:00", close: "00:00", kitchen: "00:00" }, // Thursday
    { open: "12:00", close: "00:00", kitchen: "00:00" }, // Friday
    { open: "12:00", close: "00:00", kitchen: "00:00" }  // Saturday
  ],

  // One-off days the restaurant is closed. Bookings are refused on these dates.
  closedDates: [
    { date: "2026-12-25", note: "Christmas Day" },
    { date: "2026-12-26", note: "Boxing Day" }
  ],

  // A thin announcement bar across the top of the site. Leave text empty to hide it.
  // "until" (YYYY-MM-DD) hides it automatically after that date.
  notice: {
    text: "Closed Christmas Day and Boxing Day. Open again from noon on Sunday 27 December.",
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

  // Orders and event requests. Left empty, each form opens WhatsApp with the request
  // written out. The StreetLight server fills these in, so they arrive in the dashboard.
  order: { endpoint: "" },
  eventRequests: { endpoint: "" },

  newsletter: {
    // Same idea: add an endpoint (Mailchimp, Buttondown, Formspree...) to
    // collect sign-ups. Left empty, it opens an email to you instead.
    endpoint: ""
  },

  // The plates people can order on the website, served every day. Prices aren't set
  // yet, so none show and the order says prices are confirmed when we reply.
  // photo: a dish photo in assets/img, saved as <photo>-800.webp and <photo>-1600.webp
  // season / offSeason: a plate that's only served some months, and what shows instead.
  // soldOut: true hides the plus button until it's back.
  plates: [
    {
      dish: "Steam fish",
      photo: "steam-fish-pot",
      desc: "Whole red snapper steamed with okra, carrot, string beans and tomato. Served with crackers.",
      price: 0
    },
    {
      dish: "Curry shrimp",
      photo: "curry-shrimp",
      desc: "Shrimp curried with sweet pepper and carrot, with roti on the side.",
      price: 0
    },
    {
      dish: "Tripe and beans",
      photo: "tripe-beans",
      desc: "Tripe stewed down with butter beans.",
      price: 0
    },
    {
      dish: "Grilled lobster",
      photo: "grilled-lobster",
      desc: "Grilled lobster under escovitch pickle, with mashed potato and slaw.",
      price: 0,
      // Jamaica's lobster season runs 1 July to 31 March.
      season: [7, 8, 9, 10, 11, 12, 1, 2, 3],
      offSeason: {
        dish: "Curry shrimp bowl",
        desc: "Curry shrimp with mashed potato, fried plantain and corn. Lobster is back in July.",
        price: 0,
        photo: "shrimp-bowls"
      }
    },
    {
      dish: "Fry chicken",
      photo: "fry-chicken",
      desc: "Seasoned and fried crisp.",
      price: 0
    },
    {
      dish: "Escovitch fish",
      photo: "escovitch-pair",
      desc: "Fried fish under pickled onion, carrot and scotch bonnet.",
      price: 0
    },
    {
      dish: "Seafood boil",
      photo: "seafood-boil",
      desc: "Lobster, crab, shrimp, sausage, corn and potato in a spiced sauce, with more sauce on the side.",
      price: 0
    },
    {
      dish: "Lobster platter",
      photo: "lobster-platter",
      desc: "Lobster topped with sweet pepper, onion and chilli, with roti and a cup of sauce.",
      price: 0,
      season: [7, 8, 9, 10, 11, 12, 1, 2, 3],
      offSeason: {
        dish: "Seafood bowl",
        desc: "Shrimp and crab with corn and egg in a spiced sauce. Lobster is back in July.",
        price: 0,
        photo: "seafood-bowls"
      }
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

  // The drinks, from the drinks menu. Prices aren't set yet, so none show.
  // Each group is a column on the website, like the food menu's sections.
  bar: [
    {
      id: "soft-drinks",
      title: "Soft drinks",
      items: [
        { name: "Tropical Rhythms", desc: "", price: 0 },
        { name: "Cranberry juice", desc: "", price: 0 },
        { name: "Lucozade", desc: "", price: 0 },
        { name: "Box drink", desc: "", price: 0 },
        { name: "Ting", desc: "", price: 0 },
        { name: "Pepsi", desc: "", price: 0 },
        { name: "Ginger beer", desc: "", price: 0 },
        { name: "Ginger ale", desc: "", price: 0 }
      ]
    },
    {
      id: "beers",
      title: "Beers",
      items: [
        { name: "Light beer", desc: "", price: 0 },
        { name: "Lemon beer", desc: "", price: 0 },
        { name: "Sorrel beer", desc: "", price: 0 },
        { name: "Heineken", desc: "", price: 0 },
        { name: "Red Stripe", desc: "", price: 0 },
        { name: "Dragon", desc: "", price: 0 },
        { name: "Guinness", desc: "", price: 0 },
        { name: "Rum Stripe", desc: "", price: 0 }
      ]
    },
    {
      id: "rum",
      title: "Rum and spirits",
      items: [
        { name: "Signature", desc: "", price: 0 },
        { name: "Absolut Vodka", desc: "", price: 0 },
        { name: "Skyy Vodka", desc: "", price: 0 },
        { name: "Johnnie Walker", desc: "", price: 0 },
        { name: "White rum", desc: "", price: 0 },
        { name: "JB rum", desc: "", price: 0 },
        { name: "Kingston", desc: "", price: 0 },
        { name: "Gin", desc: "", price: 0 }
      ]
    },
    {
      id: "shakes",
      title: "Shakes",
      items: [
        { name: "Vanilla", desc: "", price: 0 },
        { name: "Chocolate", desc: "", price: 0 },
        { name: "Strawberry", desc: "", price: 0 },
        { name: "Oreo", desc: "", price: 0 },
        { name: "Peanut butter", desc: "", price: 0 }
      ]
    },
    {
      id: "smoothies",
      title: "Smoothies",
      items: [
        { name: "Fruit punch", desc: "", price: 0 },
        { name: "Strawberry", desc: "", price: 0 },
        { name: "Piña colada", desc: "", price: 0 },
        { name: "Dirty banana", desc: "", price: 0 },
        { name: "Dirty papaya", desc: "", price: 0 },
        { name: "Bob Marley", desc: "", price: 0 },
        { name: "Mudslide", desc: "", price: 0 }
      ]
    },
    {
      id: "natural",
      title: "Natural juices",
      items: [
        { name: "Cucumber", desc: "", price: 0 },
        { name: "Beetroot", desc: "", price: 0 },
        { name: "June plum", desc: "", price: 0 },
        { name: "Passion pineapple", desc: "", price: 0 },
        { name: "Carrot", desc: "", price: 0 }
      ]
    }
  ]
};
