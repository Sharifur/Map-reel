/** One place for brand and SEO values. Set NEXT_PUBLIC_SITE_URL to the real domain in production. */
export const SITE = {
  name: "MapReel",
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  title: "Animated Route Map Video Maker – Free Travel Map for Reels",
  description:
    "Make an animated travel route map video in your browser. Add stops, pick a plane, train, bus, car or motorcycle, and export a vertical MP4 for Instagram Reels, TikTok and YouTube Shorts. Free, no signup, no watermark.",
};
