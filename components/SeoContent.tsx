import { SITE } from "@/lib/site";

const STEPS = [
  { t: "Add your start", d: "Search for the city or address where the trip begins. Suggestions appear as you type." },
  { t: "Add each stop", d: "Add destinations in order. Drag them up or down to reorder, or rename a label to anything you like." },
  { t: "Pick how you travel", d: "Choose plane, train, bus, car or motorcycle for every leg, so one video can fly first and drive after." },
  { t: "Set the look and timing", d: "Choose vertical, landscape or square, set 1 to 15 seconds per route, and pick a line color." },
  { t: "Export the MP4", d: "Preview the animation, then export a 1080p MP4 at 30 fps. It renders in your browser." },
];

const FEATURES = [
  { t: "Five vehicles", d: "Plane, train, bus, car and motorcycle icons that turn to face the direction of travel." },
  { t: "Follow roads", d: "Bus, car and motorcycle legs can follow the real road network instead of a straight line." },
  { t: "Flight arcs", d: "Planes fly a curved path with a shadow that drifts away as the plane climbs." },
  { t: "Two route layouts", d: "One trip (A to B to C) or every route from the same start (A to B, A to C)." },
  { t: "Three video shapes", d: "Vertical 9:16, landscape 16:9 and square 1:1." },
  { t: "Control the speed", d: "Set the time per route from 1 to 15 seconds. Total video length updates live." },
  { t: "Search any place", d: "Cities, towns, landmarks and addresses worldwide, with autosuggest." },
  { t: "Private by design", d: "The MP4 is made on your device. Your trip is never uploaded." },
];

const SPECS = [
  ["Output", "MP4 video, 30 frames per second"],
  ["Vertical (Reels, TikTok, Shorts)", "1080 × 1920 (9:16)"],
  ["Landscape (YouTube)", "1920 × 1080 (16:9)"],
  ["Square (feed posts)", "1080 × 1080 (1:1)"],
  ["Time per route", "1 to 15 seconds"],
  ["Vehicles", "Plane, train, bus, car, motorcycle"],
  ["Price, signup, watermark", "Free, none, none"],
];

const COMPARE = [
  ["Cost", "Free", "Often free with limits, or paid"],
  ["Watermark on export", "None", "Common on free exports"],
  ["Signup", "Not needed", "Often required"],
  ["Export format", "MP4", "MP4 can be a paid extra; some free tiers give other formats"],
  ["Real roads", "Yes, for bus, car and motorcycle", "Usually straight lines or arcs only"],
  ["Different vehicle per leg", "Yes", "Often one vehicle for the whole trip"],
  ["Your data", "Rendered in your browser", "Often uploaded to a server"],
];

const USE_CASES = [
  { t: "Travel Reels and TikToks", d: "Open a trip video with the route you took, in vertical 9:16, then cut to your footage." },
  { t: "Road trip maps", d: "Show a drive stop by stop with the line following the real roads." },
  { t: "Flight path animation", d: "Animate a plane between cities for a recap, an announcement or a bucket-list reveal." },
  { t: "Itineraries and tours", d: "Share a multi-stop plan with clients, friends or followers as a short video." },
  { t: "Weddings, reunions and events", d: "Show guests how to get there, or how the family travelled from different places (use the From start layout)." },
  { t: "Business, delivery and relocation", d: "Explain a journey, a shipping route or a move with a clean animated map." },
  { t: "Teaching geography and history", d: "Show a journey or an explorer's route on a real map." },
];

const TIPS = [
  "Keep Reels and TikToks short. Under 30 seconds holds attention best, so use 3 to 5 stops.",
  "Use the Follow roads option for short trips such as a city tour or a day drive. Use plane legs for long distances.",
  "Pick a bright line color that stands out against the map. Red, orange and blue read well on a phone.",
  "Short names look cleaner in the big city labels. Rename a stop to just the city.",
  "Add your own photos and footage in your video editor after the map intro, and put the map first to hook viewers.",
  "Post the vertical version for Reels, TikTok and Shorts, and export a landscape version for YouTube.",
];

export const FAQ = [
  {
    q: "How do I make an animated travel map video?",
    a: "Search for your start city, add each destination, choose a vehicle for every leg and press Export MP4. The route animates on a real map and the video is created in your browser.",
  },
  {
    q: "Is it really free? Is there a watermark?",
    a: "Yes. It is free, needs no account and the exported video has no watermark.",
  },
  {
    q: "Can I make a vertical video for Instagram Reels and TikTok?",
    a: "Yes. Choose the 9:16 format for a 1080 × 1920 video that fits Reels, TikTok and YouTube Shorts. Landscape 16:9 and square 1:1 are also available.",
  },
  {
    q: "Can the route follow real roads instead of a straight line?",
    a: "Yes. Turn on Follow roads and bus, car and motorcycle legs are drawn along the road network. It looks best for short trips such as a city tour or a road trip. Flights stay as curved flight paths and trains keep a curved line.",
  },
  {
    q: "Which vehicles can I use?",
    a: "Plane, train, bus, car and motorcycle. Each leg can use a different one, so a single video can show a flight followed by a drive.",
  },
  {
    q: "How long can the animation be?",
    a: "Each route lasts 1 to 15 seconds, which you set yourself. The video also has a short intro and a closing view of the whole trip. A four-stop trip at the default speed is about 23 seconds.",
  },
  {
    q: "What is the difference between One trip and From start?",
    a: "One trip chains the stops in order (A to B to C). From start draws every route from the first place (A to B, then A to C), which suits a home city with several destinations.",
  },
  {
    q: "What file do I get, and can I use it commercially?",
    a: "You get a standard MP4 that works in Instagram, TikTok, YouTube, CapCut, Premiere and most editors. Map data comes from OpenStreetMap contributors, so keep the credit if you publish the map prominently.",
  },
  {
    q: "Does it work on my phone?",
    a: "It works in current desktop browsers. Exporting video needs a browser with video encoding support, so use a recent Chrome, Edge or Safari on a computer for the best result.",
  },
  {
    q: "Do you upload my trip or my places anywhere?",
    a: "No. The video is rendered on your device. Only the map tiles, the place search and, if you turn it on, the road lookup contact outside services.",
  },
  {
    q: "What if a place is not found or a road route fails?",
    a: "Try a nearby larger town or add the country name. If no road is found for a leg, it stays as a curved line and the sidebar tells you.",
  },
];

const h2 = "mt-14 text-2xl font-semibold text-stone-900";

/** Crawlable text below the editor, so search engines see more than a JavaScript app. */
export default function SeoContent() {
  return (
    <section className="mx-auto max-w-3xl px-5 py-16 text-stone-800">
      <h1 className="font-display text-5xl tracking-wide text-stone-900">
        Animated Route Map Video Maker for Travel Reels
      </h1>
      <p className="mt-4 text-lg leading-relaxed">
        {SITE.name} is a free animated travel map maker. Add your stops, pick a plane, train, bus, car or motorcycle for
        each leg, and export an MP4 for Instagram Reels, TikTok and YouTube Shorts. No signup and no watermark.
      </p>

      <h2 className={h2}>How to make a travel route animation</h2>
      <ol className="mt-4 space-y-3 leading-relaxed">
        {STEPS.map((s, i) => (
          <li key={s.t}>
            <strong className="text-stone-900">
              {i + 1}. {s.t}.
            </strong>{" "}
            {s.d}
          </li>
        ))}
      </ol>

      <h2 className={h2}>Features</h2>
      <ul className="mt-4 space-y-3 leading-relaxed">
        {FEATURES.map((f) => (
          <li key={f.t}>
            <strong className="text-stone-900">{f.t}.</strong> {f.d}
          </li>
        ))}
      </ul>

      <h2 className={h2}>Make a road trip map that follows the roads</h2>
      <p className="mt-4 leading-relaxed">
        Most travel map tools draw a straight line or an arc between two points, which looks wrong for a drive. Turn on
        Follow roads and {SITE.name} looks up the real road route for every bus, car and motorcycle leg and animates the
        vehicle along it, bends and all. It is the quickest way to show a city tour, a day trip or a multi-day drive
        without tracing the route by hand in a video editor. For long distances, switch that leg to a plane and the video
        flies instead.
      </p>

      <h2 className={h2}>Video formats and specs</h2>
      <table className="mt-4 w-full border-collapse text-left text-sm">
        <tbody>
          {SPECS.map(([k, v]) => (
            <tr key={k} className="border-b border-stone-300">
              <th scope="row" className="w-1/2 py-2 pr-4 font-medium text-stone-900">
                {k}
              </th>
              <td className="py-2">{v}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 className={h2}>How it compares with other travel map animation tools</h2>
      <p className="mt-4 leading-relaxed">
        There are many travel route animation apps. Many of them put a watermark on free exports, limit how many videos
        you can make, or charge for MP4. Always test an export before you commit to a tool. Here is how {SITE.name} sits
        against typical alternatives.
      </p>
      <table className="mt-4 w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b-2 border-stone-400">
            <th className="py-2 pr-4" />
            <th className="py-2 pr-4 text-stone-900">{SITE.name}</th>
            <th className="py-2 text-stone-900">Typical alternatives</th>
          </tr>
        </thead>
        <tbody>
          {COMPARE.map(([k, a, b]) => (
            <tr key={k} className="border-b border-stone-300 align-top">
              <th scope="row" className="py-2 pr-4 font-medium text-stone-900">
                {k}
              </th>
              <td className="py-2 pr-4">{a}</td>
              <td className="py-2">{b}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 className={h2}>What you can use it for</h2>
      <ul className="mt-4 space-y-3 leading-relaxed">
        {USE_CASES.map((u) => (
          <li key={u.t}>
            <strong className="text-stone-900">{u.t}.</strong> {u.d}
          </li>
        ))}
      </ul>

      <h2 className={h2}>Tips for a travel map video that gets watched</h2>
      <ul className="mt-4 list-disc space-y-2 pl-5 leading-relaxed">
        {TIPS.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>

      <h2 className={h2}>Frequently asked questions</h2>
      <dl className="mt-4 space-y-5">
        {FAQ.map((item) => (
          <div key={item.q}>
            <dt className="font-semibold text-stone-900">{item.q}</dt>
            <dd className="mt-1 leading-relaxed">{item.a}</dd>
          </div>
        ))}
      </dl>

      <p className="mt-14 text-xs text-stone-500">Map data © OpenStreetMap contributors.</p>
    </section>
  );
}
