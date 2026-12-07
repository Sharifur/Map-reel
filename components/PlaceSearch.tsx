"use client";

import { useEffect, useRef, useState } from "react";
import { mdiLoading, mdiMagnify, mdiMapMarkerOutline } from "@mdi/js";
import { Icon } from "./Icon";
import { searchPlaces } from "@/lib/geocode";
import type { Place } from "@/lib/types";

interface Props {
  placeholder: string;
  onPick: (place: Place) => void;
  autoFocus?: boolean;
  disabled?: boolean;
}

export default function PlaceSearch({ placeholder, onPick, autoFocus, disabled }: Props) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Place[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const [up, setUp] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setResults([]);
      setLoading(false);
      setError(null);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    const timer = setTimeout(() => {
      searchPlaces(term, ctrl.signal)
        .then((r) => {
          setResults(r);
          setActive(0);
          setError(null);
          setOpen(true);
        })
        .catch((e: unknown) => {
          if ((e as Error).name !== "AbortError") setError("Search is unavailable right now.");
        })
        .finally(() => {
          if (!ctrl.signal.aborted) setLoading(false);
        });
    }, 280);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [q]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  // open the list upward when there is not enough room below the field
  useEffect(() => {
    if (!open || !boxRef.current) return;
    const r = boxRef.current.getBoundingClientRect();
    const below = window.innerHeight - r.bottom;
    setUp(below < 300 && r.top > below);
  }, [open, results]);

  const pick = (p: Place) => {
    onPick(p);
    setQ("");
    setResults([]);
    setOpen(false);
  };

  return (
    <div ref={boxRef} className="relative">
      <label className="flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2.5 shadow-[0_1px_0_rgba(0,0,0,0.03)] transition focus-within:border-stone-400 focus-within:ring-4 focus-within:ring-stone-200/60">
        <Icon path={loading ? mdiLoading : mdiMagnify} size={18} className={loading ? "animate-spin text-stone-400" : "text-stone-400"} />
        <input
          value={q}
          disabled={disabled}
          autoFocus={autoFocus}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (!results.length) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => (a + 1) % results.length);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => (a - 1 + results.length) % results.length);
            } else if (e.key === "Enter") {
              e.preventDefault();
              pick(results[active]);
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
          placeholder={placeholder}
          className="w-full bg-transparent text-[14px] text-stone-900 outline-none placeholder:text-stone-400"
        />
      </label>

      {open && (results.length > 0 || error) && (
        <ul className={`absolute z-30 max-h-72 w-full overflow-auto rounded-xl border border-stone-200 bg-white p-1 shadow-xl ${up ? "bottom-full mb-1.5" : "mt-1.5"}`}>
          {error && <li className="px-3 py-2 text-sm text-stone-500">{error}</li>}
          {results.map((r, i) => (
            <li key={r.id}>
              <button
                type="button"
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(r)}
                className={`flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left ${i === active ? "bg-stone-100" : ""}`}
              >
                <Icon path={mdiMapMarkerOutline} size={18} className="mt-0.5 shrink-0 text-stone-400" />
                <span className="min-w-0">
                  <span className="block truncate text-[14px] font-medium text-stone-900">{r.name}</span>
                  {r.subtitle && <span className="block truncate text-xs text-stone-500">{r.subtitle}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
