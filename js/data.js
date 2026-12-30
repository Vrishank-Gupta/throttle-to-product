// =====================================================================
//  THROTTLE TO PRODUCT: level data
//  All résumé content lives here. Positions are relative to the start
//  of each chapter (dx, in px). "up" = height above the local ground.
// =====================================================================

const GAME_DATA = {
  name: "Vrishank Gupta",
  links: [
    { label: "LinkedIn", url: "https://www.linkedin.com/in/vrishank-gupta/" },
    { label: "GitHub", url: "https://github.com/Vrishank-Gupta" },
    { label: "Website", url: "https://vrishankgupta.in/" },
    { label: "Email", url: "mailto:hello@vrishankgupta.in" },
  ],

  // PC-build side quest: one part hidden per level (mostly up high). Bring all 6 to the battlestation.
  parts: [
    { ch: "nsit",  dx: 2640, up: 330, id: "CPU", color: "#9be7ff" },
    { ch: "mmt",   dx: 1650, up: 300, id: "RAM", color: "#7cf29c" },
    { ch: "fk",    dx: 1700, up: 330, id: "SSD", color: "#ffd23f" },
    { ch: "adobe", dx: 1130, up: 300, id: "GPU", color: "#ff4d6d" },
    { ch: "isb",   dx: 2940, up: 330, id: "PSU", color: "#ffb35c" },
    { ch: "dbox",  dx: 2330, up: 300, id: "RGB", color: "#ff9ecb" },
  ],

  // NPCs: stand next to one and press E to chat. They cycle through `lines`.
  // `react` lines fire first, once each, when the condition matches how you're playing
  // ({coffee}, {meetings}, {time}... are filled in live). `honk` is their reply to H.
  npcs: [
    { ch: "garage", dx: 560,  name: "Mechanic bhaiya",  shirt: "#4a5568",
      honk: "Horn's fine. Your timing isn't.",
      react: [ { when: ["ghost", ">=", 1], line: "Back again? Your ghost left a while ago. Didn't even wave." } ],
      lines: [
        "{name,} third time this month. Is the bike broken, or are you avoiding your Jira board?",
        "Put an RGB strip on your headlight. Doesn't make it faster. Makes you happier.",
        "You've lost your charger again. It'll turn up. It always does, somewhere near coffee." ] },
    { ch: "nsit",   dx: 1850, name: "Senior",           shirt: "#2f855a",
      honk: "Not outside the director's office, bhai.",
      react: [ { when: ["flips", ">=", 1], line: "A backflip on campus? Disciplinary committee meets Thursday." },
               { when: ["bugs", ">=", 1], line: "You squashed a bug and didn't write a test. Very final year of you." } ],
      lines: [
        "Mass bunk tomorrow. Show up and you're the class traitor.",
        "CV tip: Hello World in five languages makes you a polyglot.",
        "I got placed by answering 'it depends' to everything. I'm an architect now." ] },
    { ch: "mmt",    dx: 450,  name: "Tourist",          shirt: "#dd6b20",
      honk: "Honk again and I'm leaving a one-star review.",
      react: [ { when: ["coffee", ">=", 2], line: "{coffee} coffees and we haven't even reached Goa. Is this a work trip?" } ],
      lines: [
        "Typed 'Go' at 2 am and Goa showed up in 40 ms. Was that you? Thanks, I guess.",
        "Booked a sea-view room. The sea is the TV screensaver.",
        "Why does the price go up every time I refresh? Be honest." ] },
    { ch: "fk",     dx: 650,  name: "Delivery partner", shirt: "#2b6cb0",
      honk: "I've been honked at by better. Mostly trucks.",
      react: [ { when: ["parcels", ">=", 1], line: "You picked up {parcels} of my parcels? Sign here. And here. And here." } ],
      lines: [
        "Big Billion Days. Delivered 300 parcels, dreamt about 300 more.",
        "Customer wasn't home, so I left it with the guard. The guard has a shop now.",
        "Your route planner sent me down this road. Pothole every 40 metres. Coincidence?" ] },
    { ch: "adobe",  dx: 450,  name: "Designer",         shirt: "#c53030",
      honk: "Ctrl+Z that honk, please.",
      react: [ { when: ["busted", ">=", 1], line: "Heard you got busted. Wear the hoodie like you mean it." } ],
      lines: [
        "final_v2_FINAL_actually_final.pdf. You built the PDF APIs. Fix my life.",
        "You called it 'just a PDF'. We're not speaking.",
        "Can you make the logo bigger? Not you. I'm practising for my client." ] },
    { ch: "isb",    dx: 1350, name: "Classmate",        shirt: "#6b46c1",
      honk: "Was that a honk or a pitch? Either way, it needs a TAM slide.",
      react: [ { when: ["dogs", ">=", 1], line: "The campus dogs like you more than the placement committee does." } ],
      lines: [
        "You know Python? Great, you're doing the Excel model. Same thing.",
        "My startup is Uber for chai. Pre-revenue, post-chai.",
        "Networking dinner at 8. Bring your elevator pitch and a plate." ] },
    { ch: "dbox",   dx: 520,  name: "Colleague",        shirt: "#319795",
      honk: "Was that a P0, or are you just happy to see me?",
      react: [ { when: ["meetings", ">=", 2], line: "You declined {meetings} meetings on the way in. Teach me." } ],
      lines: [
        "Quick five minutes? I've booked an hour, just in case.",
        "Your chatbot closed my ticket before I finished typing it. I feel replaced.",
        "Let's take this offline. We are offline. Let's go further offline." ] },
    { ch: "hero",   dx: 600,  name: "Smart doorbell",   shirt: "#1a202c", bot: true,
      honk: "Loud noise detected. Clip saved to the cloud. Forever.",
      react: [ { when: ["named", ">=", 1], line: "Face match: {name}. Confidence 99%. Product manager confidence: 41%." },
               { when: ["coffee", ">=", 3], line: "Coffees logged this run: {coffee}. I'm required to report this." },
               { when: ["mins", ">=", 3], line: "You've been on the road for {time}. Your ghost would like a word." } ],
      lines: [
        "Person detected: 99%. Product manager detected: 41%.",
        "Motion at 2:14 am. It was you, making coffee. Again.",
        "Your charger isn't here either. I checked every frame.",
        "I have seen everything. I have told no one. Yet." ] },
    { ch: "finale", dx: 560,  name: "Barista",          shirt: "#744210",
      honk: "Indoor horn, please.",
      react: [ { when: ["coffee", ">=", 5], line: "That's {coffee} coffees this run. Your heart rate is doing a speedrun." } ],
      lines: [
        "{name,} your charger's been behind my counter since level one. Everyone knew.",
        "Light-roast pour-over, 1:16 at 93°C. You've told me the ratio three times.",
        "People from your AI course keep asking me about prompts. I just make coffee." ] },
  ],

  eras: {
    biker:   { label: "Just a biker",                 decay: 0,    honk: "Vroom." },
    student: { label: "Student, backpack on",         decay: 0.15, honk: "Beep. (skipping class)" },
    dev:     { label: "Disguise #1: developer hoodie", decay: 0.3,  honk: "Beep. (it's compiling)" },
    pm:      { label: "Disguise #2: PM blazer",        decay: 0.55, honk: "Sorry, was I on mute?" },
  },

  words: {
    biker:   ["XP"],
    student: ["DSA", "C++", "Hello World"],
    dev:     ["git push", "LGTM", "Ship it", "Hotfix"],
    pm:      ["Synergy", "North Star", "Circle back", "Bandwidth", "Take it offline", "Alignment"],
  },

  quips: {
    biker:   ["Pothole. Classic Delhi.", "Respawning. Ego still loading.", "That cone came out of nowhere."],
    student: ["Segmentation fault (core dumped).", "The deadline got there first.", "Compiler error."],
    dev:     ["NullPointerException.", "Works on my machine.", "That stack trace is longer than this road."],
    pm:      ["Pulled into another meeting.", "That's a P0 now.", "Scope creep.", "Someone wants a quick demo."],
  },

  busted: [
    "You said 'torque' in sprint planning.",
    "You estimated a story in FPS.",
    "You called the roadmap 'the skill tree'.",
    "You asked where the sprint's respawn point is.",
    "You put 'speedrun' in the project timeline.",
    "You checked GPU prices during the all-hands.",
  ],

  meetings: ["Quick sync?", "Sprint planning", "Alignment call", "All-hands", "Status update", "1:1 (moved)", "Pre-meeting"],

  chapters: [
    // ------------------------------------------------------------ GARAGE
    {
      key: "garage", title: "The Garage", sub: "Origin story", era: "biker", len: 2600,
      sky: ["#ff9a5a", "#ffe2b5"], far: "#b0634e", scene: "hills",
      terrain: [ { t: "hill", dx: 700, w: 500, h: 50 }, { t: "pit", dx: 2150, w: 170 } ],
      props: [ { t: "garage", dx: 60 } ],
      boards: [
        { dx: 380, title: "Vrishank Gupta", lines: ["Gamer, PC builder, weekend rider.", "Became a developer by accident,", "then a product manager on purpose."] },
        { dx: 1050, title: "How to play", lines: ["→ move   ← brake   Space jump (twice)", "↓ in the air to flip   E to talk", "Hit the ? blocks from below", "Missed a sign? Tab opens the quest log"],
          touch: ["▶ to ride, ◀ to brake", "Jump, then Jump again in the air", "Hit the ? blocks from below", "Missed a sign? Open the quest log"] },
        { dx: 1950, title: "Pothole ahead", lines: ["Delhi since 1999.", "So is this pothole. Jump it."] },
      ],
      blocks: [
        { dx: 1480, up: 200, title: "Player profile", lines: ["Gamer, PC builder, coder", "Weekends: hills and highways", "Writes code at 2am, mostly for fun"] },
        { dx: 1640, up: 200, title: "Fuel", lines: ["Specialty coffee", "French press or moka pot", "☕ makes you fast and invincible for a bit"] },
      ],
    },

    // ------------------------------------------------------------ NSIT
    {
      key: "nsit", level: 1, title: "NSIT Delhi", sub: "B.E. Computer Engineering · 2016–2020", era: "student", len: 3900,
      sky: ["#4f9fe6", "#d2ebff"], far: "#6d8db0", scene: "campus",
      terrain: [ { t: "hill", dx: 1400, w: 600, h: 80 } ],
      props: [ { t: "speedcam", dx: 450 }, { t: "booth", dx: 3700, label: "HOODIES", sub: "Developer starter kit" } ],
      boards: [
        { dx: 700, title: "NSIT Delhi", lines: ["B.E. Computer Engineering, 2016–2020.", "Went for the canteen, stayed for the labs."] },
        { dx: 2050, title: "Debugging Society", lines: ["Ran it. Helped 900+ juniors fix their bugs.", "There are bugs ahead. Stomp them."] },
        { dx: 3300, title: "Smart India Hackathon", lines: ["National finalist, 2019.", "Built for PD Hinduja Hospital, on no sleep."] },
      ],
      blocks: [
        { dx: 1150, up: 200, title: "JEE Mains", lines: ["99.98 percentile", "290 / 360"] },
        { dx: 2900, up: 400, title: "Internships", lines: ["2017 · NITI Aayog: Atal Tinkering Labs portal", "2019 · Publicis Sapient: dev-pipeline dashboard"] },
      ],
      plats: [ { dx: 2560, up: 165, w: 180 }, { dx: 2840, up: 240, w: 160, move: 90 } ],
      enemies: [ { t: "bug", dx: 2400, range: 120 }, { t: "bug", dx: 2750, range: 140 }, { t: "bug", dx: 3150, range: 100 } ],
    },

    // ------------------------------------------------------------ MAKEMYTRIP
    {
      key: "mmt", level: 2, title: "MakeMyTrip", sub: "Software Engineer · Hotels · 2020–21", era: "dev", len: 3700,
      sky: ["#f0a93b", "#ffeab0"], far: "#cf9450", scene: "desert",
      terrain: [
        { t: "hill", dx: 900, w: 600, h: 90 }, { t: "hill", dx: 1500, w: 700, h: 140 }, { t: "hill", dx: 2200, w: 450, h: 70 },
        { t: "ramp", dx: 2800, w: 280, h: 90 }, { t: "pit", dx: 3080, w: 230 },
      ],
      props: [],
      boards: [
        { dx: 300, title: "MakeMyTrip · Hotels", lines: ["First job. Backend for hotel search.", "Type 'Go', get 'Goa'. That was the", "Elasticsearch pipeline I built."] },
        { dx: 3420, title: "Hackathons", lines: ["Won two back to back.", "A hotels + flights app, built in 24 hours."] },
      ],
      blocks: [
        { dx: 720, up: 200, title: "Faster search", lines: ["Query times down 20%", "Caching across 4 clusters: ~$10k a year saved"] },
        { dx: 1800, up: 200, title: "Gulf launch", lines: ["Hotels live in 6 GCC countries", "9,000+ hotels translated to Arabic", "~20K searches a second"] },
      ],
      enemies: [ { t: "bug", dx: 1250, range: 90 }, { t: "bug", dx: 2450, range: 120 } ],
    },

    // ------------------------------------------------------------ FLIPKART
    {
      key: "fk", level: 3, title: "Flipkart", sub: "SDE · Ekart e2e planner · 2021–22", era: "dev", len: 3700,
      sky: ["#4a8fd8", "#c2e0ff"], far: "#5a7ea8", scene: "warehouse",
      terrain: [ { t: "hill", dx: 2450, w: 320, h: 50 }, { t: "pit", dx: 3300, w: 180 } ],
      props: [],
      parcels: [ { dx: 900, up: 45 }, { dx: 1700, up: 230 }, { dx: 2650, up: 45 } ],
      boards: [
        { dx: 300, title: "Flipkart · Ekart", lines: ["Planned how parcels move across India.", "Collect all three 📦 for Multi-Pickup."] },
        { dx: 1950, title: "Big Billion Days", lines: ["Built services for India's biggest sale.", "Grafana caught three fires before", "customers did. Mind the cones."] },
      ],
      blocks: [ { dx: 2950, up: 200, title: "Ace Alliance Award", lines: ["For Big Billion Days shipment planning", "Last-mile scanning time down 45%"] } ],
      plats: [ { dx: 1600, up: 160, w: 200 } ],
      enemies: [ { t: "cone", dx: 1200 }, { t: "cone", dx: 2600 }, { t: "cone", dx: 2820 }, { t: "bug", dx: 1400, range: 100 } ],
    },

    // ------------------------------------------------------------ ADOBE
    {
      key: "adobe", level: 4, title: "Adobe", sub: "MTS 2 · Document Cloud · 2022–23", era: "dev", len: 3900,
      sky: ["#e0605a", "#ffd9cc"], far: "#a8524c", scene: "office",
      terrain: [
        { t: "ramp", dx: 700, w: 300, h: 100, skin: "pdf" }, { t: "pit", dx: 1000, w: 220 },
        { t: "ramp", dx: 1750, w: 260, h: 80, skin: "pdf" }, { t: "hill", dx: 2550, w: 700, h: 120 },
      ],
      props: [ { t: "booth", dx: 3750, label: "BLAZERS", sub: "No questions asked" } ],
      boards: [
        { dx: 300, title: "Adobe · Document Cloud", lines: ["APIs developers use to work with PDFs.", "The ramps ahead are PDFs. Use them."] },
        { dx: 2150, title: "Playground service", lines: ["Try-before-you-buy for Adobe's APIs,", "built from scratch. 680+ companies used it.", "Also 2nd of 58 teams at a hackathon."] },
        { dx: 3400, title: "Then", lines: ["Started caring more about what to build", "than how. Business school next."] },
      ],
      blocks: [
        { dx: 1360, up: 200, title: "Power Automate connector", lines: ["PDF accessibility, built with Microsoft", "PDF workflows at 97+ firms (Dell, UCLA…)"] },
        { dx: 1520, up: 200, title: "Spot Award", lines: ["Top 3% of the division"] },
      ],
      enemies: [ { t: "bug", dx: 2050, range: 120 }, { t: "bug", dx: 3300, range: 90 } ],
    },

    // ------------------------------------------------------------ ISB
    {
      key: "isb", level: 5, title: "ISB Hyderabad", sub: "PGP (MBA) · Marketing & Strategy · 2023–24", era: "pm", len: 3600,
      sky: ["#7b6fd6", "#e2dcff"], far: "#6c5fa8", scene: "campus",
      terrain: [ { t: "hill", dx: 1950, w: 300, h: 50 } ],
      props: [],
      dogs: { from: 1300, to: 3500 },
      boards: [
        { dx: 300, title: "ISB Hyderabad", lines: ["MBA, class of 2024. Marketing and Strategy.", "Learned the 2x2. Still drawing them."] },
        { dx: 900, title: "Disguise #2", lines: ["Blazer over the hoodie. A lanyard.", "Sticky notes. Says 'synergy' unprompted."] },
        { dx: 1600, title: "Campus dogs app", lines: ["Feeding and tracking for 50+ campus dogs.", "These three still follow me around."] },
        { dx: 3150, title: "Heads up", lines: ["The disguise drains faster from here.", "Buzzwords keep it topped up."] },
      ],
      blocks: [ { dx: 2350, up: 200, title: "AI club", lines: ["Ran 10+ ML and AI workshops, 260+ people", "An AI contest with 3,000+ participants"] } ],
      plats: [ { dx: 2620, up: 150, w: 160, move: 70 }, { dx: 2860, up: 230, w: 160, move: 110 } ],
    },

    // ------------------------------------------------------------ DARWINBOX
    {
      key: "dbox", level: 6, title: "Darwinbox", sub: "Product Manager · Bots & Helpdesk · 2024–25", era: "pm", len: 4000,
      sky: ["#3b82c4", "#d0e7fb"], far: "#4c6f96", scene: "towers",
      terrain: [ { t: "ramp", dx: 1950, w: 260, h: 80 }, { t: "pit", dx: 2210, w: 200 } ],
      props: [ { t: "warn", dx: 700, text: "Meetings ahead" } ],
      boards: [
        { dx: 300, title: "Darwinbox · Bots & Helpdesk", lines: ["First PM role. One chatbot across", "web, mobile, Teams and Slack.", "Watch out for falling meeting invites."] },
        { dx: 2750, title: "Sales, apparently", lines: ["8 demos, 7 pilots, one 44-client webinar.", "17 leads. 12 paying clients."] },
      ],
      blocks: [
        { dx: 1500, up: 200, title: "AI routing engine", lines: ["Classifies and routes tickets on its own", "3 upsells worth ₹23 lakh"] },
        { dx: 3400, up: 200, title: "Also shipped", lines: ["An MCP-server architecture POC", "Survey confidentiality fix: adoption +23%"] },
      ],
      enemies: [
        { t: "meeting", dx: 950 }, { t: "meeting", dx: 1300 }, { t: "meeting", dx: 1700 },
        { t: "meeting", dx: 3200 }, { t: "meeting", dx: 3600 }, { t: "cone", dx: 3850 },
      ],
    },

    // ------------------------------------------------------------ HERO ELECTRONIX
    {
      key: "hero", level: 7, title: "Hero Electronix", sub: "Product Manager · AI & Customer Service · 2025–now", era: "pm", len: 4500,
      sky: ["#24264f", "#7a5aa6"], far: "#3a2f66", scene: "city", night: true,
      terrain: [],
      props: [ { t: "aicam", dx: 900 } ],
      autopilot: { from: 1800, to: 2600 },
      boss: { arena: 3300, spawn: 3950, gate: 4380 },
      boards: [
        { dx: 300, title: "Hero Electronix", lines: ["Joined Hero. The smart-camera one,", "not the motorcycle one.", "Shipping anyway."] },
        { dx: 1450, title: "Support, automated", lines: ["The chatbot handles 58% of tickets.", "Calls down 26%. 320+ flows, 40+ devices.", "It drives the next stretch for you."] },
        { dx: 2160, pin: true, title: "We probably met here", lines: ["{name,} if you're reading this from Hero, hi.", "This is the level you're in.", "Any bugs here are shared ownership."] },
        { dx: 3250, title: "Final boss", lines: ["The Stakeholder.", "Three stomps gets the roadmap approved."] },
      ],
      blocks: [
        { dx: 1100, up: 200, title: "Smart AI alerts", lines: ["Person detection and intruder alerts", "Motion intelligence on cameras and doorbells"] },
        { dx: 2800, up: 200, title: "CRM + device telemetry", lines: ["Resolution time down 23 hours", "Field visits −48%, replacements −31%"] },
        { dx: 2960, up: 200, title: "Ask the database", lines: ["LLM analytics over MySQL", "Leadership skips the BI queue"] },
      ],
    },

    // ------------------------------------------------------------ FINALE
    {
      key: "finale", title: "Founder Street", sub: "Nights and weekends", era: "pm", len: 3400,
      sky: ["#ff8a5c", "#ffd9a8"], far: "#9c4f4a", scene: "hills",
      terrain: [],
      // Side ventures. `tag` shows under the shop name.
      props: [
        { t: "cafe", dx: 250, name: "ALL THE COFFEE", tag: "Learn to build with AI · allthecoffee.in" },
        { t: "shop", dx: 760,  name: "NukkadSale",   tag: "App for WhatsApp sellers", color: "#e8532f", awning: "#ffd23f" },
        { t: "shop", dx: 1110, name: "WonderVastra", tag: "Innerwear + thermals", color: "#7b2cbf", awning: "#ff9ecb" },
        { t: "shop", dx: 1460, name: "Miraco",       tag: "Vegetarian café, Delhi", color: "#2b6cb0", awning: "#9be7ff" },
        { t: "rig", dx: 2250 },
        { t: "flag", dx: 3050 },
      ],
      boards: [
        { dx: 1850, title: "Side projects", lines: ["NukkadSale: shop app for WhatsApp sellers", "WonderVastra: innerwear, shipped across India", "Miraco: vegetarian café in Delhi", "All The Coffee: an AI course for non-coders"] },
        { dx: 2650, title: "Thanks for playing", lines: ["Coffee, a code jam or a LAN party.", "I'm in for all three."] },
      ],
      blocks: [ { dx: 1300, up: 200, title: "Founder, part-time", lines: ["Four side ventures,", "built on nights and weekends."] } ],
    },
  ],
};
