"use client";

import dynamic from "next/dynamic";

// The editor uses WebGL and browser video APIs, so it only renders in the browser
const Editor = dynamic(() => import("@/components/Editor"), {
  ssr: false,
  loading: () => (
    <div className="grid h-dvh place-items-center bg-[#efece6] text-sm text-stone-500">Loading editor…</div>
  ),
});

export default function EditorLoader() {
  return <Editor />;
}
