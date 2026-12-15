// The one game list every mockup reads. Load with a plain <script> tag; it sets
// window.LOOPBACK_GAMES so the pages also work from file:// and python's http.server.
//
// status: "play"   -> runs in the browser today, `url` launches it
//         "source" -> public repo, native build, `url` points at GitHub
//         "soon"   -> in development, no public link yet
window.LOOPBACK_GAMES = [
  {
    id: "nutshell-ninja",
    title: "Nutshell Ninja",
    tagline: "A ninja squirrel with a twig katana",
    blurb:
      "Hazel fights through the Whispering Oaks to the Bramble Badger with hazelnut nunchaku, acorn-cap shuriken and a bag of woodland bombs. A 3D side-scroller in your browser.",
    genre: "3D action side-scroller",
    platform: "Browser · keyboard or gamepad",
    status: "play",
    url: "https://loopback-games.github.io/nutshell-ninja/",
    shot: "assets/shots/nutshell-ninja-title.jpg",
    colors: ["#e8892b", "#3f7d3a", "#f6d28b"],
  },
  {
    id: "pinball",
    title: "Loopback Pinball",
    tagline: "Three tables, zero image files",
    blurb:
      "Three pinball machines that run on a phone or a desktop. Every pixel is drawn and every sound is synthesized while you play.",
    genre: "Pinball",
    platform: "Browser · phone or desktop",
    status: "play",
    url: "https://loopback-games.github.io/pinball/",
    shot: "assets/shots/pinball.jpg",
    colors: ["#38e1ff", "#ff3dbb", "#0b0f2a"],
  },
  {
    id: "chess",
    title: "Loopback Chess",
    tagline: "Send a link, play a friend",
    blurb:
      "Real-time or daily multiplayer chess with no accounts. Create a game, share the link, play. Pixel pieces, chiptune sound, live clocks.",
    genre: "Multiplayer chess",
    platform: "Browser · online multiplayer",
    status: "play",
    url: "https://loopback-games.github.io/chess/",
    shot: "assets/shots/chess.jpg",
    colors: ["#5ee0ef", "#b04cf0", "#1a1026"],
  },
  {
    id: "solitaire",
    title: "Solitaire",
    tagline: "Klondike, dealt by a stylesheet",
    blurb:
      "Klondike in a browser tab. No install, no account, no ads, no tracking. CSS owns every pixel, down to the winning cascade.",
    genre: "Card game",
    platform: "Browser · phone or desktop",
    status: "play",
    url: "https://loopback-games.github.io/solitaire/",
    shot: "assets/shots/solitaire.jpg",
    colors: ["#f5efe0", "#d4453b", "#2a2036"],
  },
  {
    id: "scrapburn",
    title: "Scrapburn",
    tagline: "Combat kart racing, built from scrap",
    blurb:
      "A combat kart racer on Rivet, an original Rust engine. Grand Prix, Time Trial and Elimination, a garage of chassis and paint, and online races with friends.",
    genre: "Combat kart racer",
    platform: "Linux & Windows · Rust engine",
    status: "source",
    url: "https://github.com/Loopback-Games/scrapburn",
    shot: "assets/shots/scrapburn-title.jpg",
    colors: ["#ff6a1a", "#ffd23d", "#2b1d14"],
  },
  {
    id: "duskfall",
    title: "Duskfall",
    tagline: "Falling blocks under a pixel sunset",
    blurb:
      "A falling-block puzzle set against hand-painted pixel skies. Clear rows, hold a piece for later, and play out the evening in Sunset Valley, Aurora Lake or Orbit Sands.",
    genre: "Falling-block puzzle",
    platform: "Browser · keyboard or touch",
    status: "soon",
    url: null,
    shot: "assets/shots/duskfall.jpg",
    colors: ["#ffb780", "#9950a7", "#181036"],
  },
  {
    id: "null-protocol",
    title: "Null Protocol",
    tagline: "Six degrees of freedom, eight pilots",
    blurb:
      "First-person cockpit dogfighting in zero gravity for up to eight pilots. Bots fill the empty seats. Customize hull, paint, decals and exhaust in the hangar.",
    genre: "6DOF space dogfighter",
    platform: "Desktop · in development",
    status: "soon",
    url: null,
    shot: null,
    colors: ["#7cf7ff", "#1b2bff", "#05060f"],
  },
  {
    id: "roots-of-iron",
    title: "Roots of Iron",
    tagline: "Restore the soil. Rebuild the valley.",
    blurb:
      "A cozy fantasy farming and settlement game. In Ashbrook, a war-weary veteran heals scarred soil, grows crops through four seasons and makes room for the valley's first new neighbor.",
    genre: "Cozy farming & settlement",
    platform: "Windows & Linux · in development",
    status: "soon",
    url: null,
    shot: null,
    colors: ["#8bbf4a", "#c98a3c", "#3b2a1c"],
  },
  {
    id: "treeline",
    title: "Treeline",
    tagline: "Off-road, full send, through the trees",
    blurb:
      "An arcade off-road racer built in Unreal Engine. Trucks and a quad, forest trails and open woods, flips, air control, and unlimited boost held in check by engine heat.",
    genre: "Arcade off-road racer",
    platform: "Desktop · in development",
    status: "soon",
    url: null,
    shot: null,
    colors: ["#2f6b3a", "#d9a441", "#16231a"],
  },
];
