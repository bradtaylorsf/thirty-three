// Everything you might want to change lives in this file.
window.CONFIG = {
  timezone: "America/Los_Angeles",
  unlock_hour: 6, // 6:00 AM in that timezone, whatever the phone's clock is set to

  code: "40",

  // The password for the whole page (capitals and spaces don't matter). The word itself isn't stored here,
  // only SHA-256 of "thirty-three:" + the word in capitals. To turn the password off, set password_hash to "".
  password_hash: "412d41334057f037eb7fd51a006bf5f3e313cf824370550f4634a6a0b0f9dbea",
  password_hint: "Hint: the initials of the place we met.",
  password_wrong: ["Nope. I'm writing that down.", "That's not it. I have all day.", "Wrong. Lovely guess, though.", "Still no. Read the hint. It's romantic."],

  // SHA-256 of the private preview word (the word itself is not in this repo)
  preview_hash: "a61e285ee26fa311355b97a3d0c48c38259c28606a38320591ac6eff2a564e6a",

  // THE SWITCH. true: doors 40, "Fine. FORTY." and "From Bradley" stay shut, with no date and no countdown.
  // On the day: set it to false (and follow "Open the saved doors" in README.md). 40 then opens as before,
  // and the last two open with the code 40.
  held: true,
  held_doors: [7, 8, 9],
  hold_sign: "Saved for when we're together.",
  hold_date: "When we're together",
  hold_lines: ["Not yet. Some things you open in person.", "No countdown on this one. It opens when Bradley walks in.", "Bradley has this one. I have a clipboard."],

  // The song at the top of the page. To take it off, set song to null.
  song: {
    title: "Forty Walks In Anyway",
    note: "Your birthday song. 33 objects to the title.",
    file: "audio/forty-walks-in-anyway.m4a",
  },

  // To add a video: save it with the exact name in `file`, and its picture with the name in `poster`.
  videos: [
    {
      n: 0, number_label: "33", title: "33 Holds the Door",
      teaser: "A very small bouncer would like to see some ID.",
      unlock_date: "2026-12-13", needs_code: false,
      file: "videos/33-k7w2mq9d.mp4",
      poster: "posters/33-cs29686u.jpg",
    },
    {
      n: 1, number_label: "34", title: "34 Knocks",
      teaser: "Someone is knocking. They seem nervous. They should be.",
      unlock_date: "2026-12-13", needs_code: false,
      file: "videos/34-x4h8tz3n.mp4",
      poster: "posters/34-nahu4cq6.jpg",
    },
    {
      n: 2, number_label: "35", title: "35 Knocks",
      teaser: "Smooth voice. Suspicious eyebrows. Not on the list.",
      unlock_date: "2026-12-14", needs_code: false,
      file: "videos/35-5nzypnju.mp4",
      poster: "posters/35-5nzypnju.jpg",
    },
    {
      n: 3, number_label: "36", title: "36 Knocks",
      teaser: "This one said \"darling\" twice before the door even opened.",
      unlock_date: "2026-12-15", needs_code: false,
      file: "videos/36-denygh2g.mp4",
      poster: "posters/36-denygh2g.jpg",
    },
    {
      n: 4, number_label: "37", title: "37 Knocks",
      teaser: "Very polite. Very slow. 33 is already yawning.",
      unlock_date: "2026-12-16", needs_code: false,
      file: "videos/37-5rzpkr7u.mp4",
      poster: "posters/37-5rzpkr7u.jpg",
    },
    {
      n: 5, number_label: "38", title: "38 Knocks",
      teaser: "Says they're \"just popping in.\" Nobody just pops in.",
      unlock_date: "2026-12-17", needs_code: false,
      file: "videos/38-6mkhe8uz.mp4",
      poster: "posters/38-6mkhe8uz.jpg",
    },
    {
      n: 6, number_label: "39", title: "39 Knocks",
      teaser: "There was a trumpet. At six in the morning. A trumpet.",
      unlock_date: "2026-12-18", needs_code: false,
      file: "videos/39-udjh6b6w.mp4",
      poster: "posters/39-udjh6b6w.jpg",
    },
    {
      n: 7, number_label: "40", title: "40 Knocks",
      teaser: "33 has turned off the lights and is pretending nobody's home.",
      unlock_date: "2026-12-19", needs_code: false,
      file: "videos/40-ba75e9a8.mp4",
      poster: "posters/40-ba75e9a8.jpg",
    },
    {
      n: 8, number_label: "!!", title: "Fine. FORTY.",
      teaser: "33 would like to make a statement.",
      unlock_date: "2026-12-19", needs_code: true,
      file: "videos/finale-4bc896c1.mp4",
      poster: "posters/finale-4bc896c1.jpg",
    },
    {
      n: 9, number_label: "♥", title: "From Bradley",
      teaser: "No riddle on this one.",
      unlock_date: "2026-12-19", needs_code: true,
      file: "videos/from-bradley-3568f047.mp4",
      poster: "posters/from-bradley-3568f047.jpg",
    },
  ],

  // What 33 says when someone taps a locked door. {day} becomes that door's weekday.
  locked_lines: [
    { text: "Nice try. It's not your birthday... oh wait, it is. Still no.", only_on: "2026-12-13" },
    { text: "The door says {day}. The door is never wrong." },
    { text: "33 is guarding this one personally. Hi. I'm 33." },
    { text: "Let me check the list. You're on it. The time isn't." },
    { text: "Knocking louder does not make it {day}." },
    { text: "I saw that. I see everything. I have two threes' worth of eyes." },
    { text: "No peeking. The door is paper, but my resolve is cardstock." },
    { text: "You look lovely today. Door's still locked." },
  ],

  // What 33 says when someone taps 33.
  hello_lines: [
    "Careful. I crease.",
    "Thirty-three. It's on the clipboard, so it's official.",
    "Yes, the bow tie is real. Real paper.",
    "Ma'am, I'm working.",
    "Between us? You're my favourite guest.",
  ],
};
