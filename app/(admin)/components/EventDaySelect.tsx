"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

export interface EventDayOption {
  value: string;
  label: string;
}

export function EventDaySelect({
  id,
  label,
  options,
  value,
  onChange,
  className = "w-full sm:w-48",
}: {
  id: string;
  label: string;
  options: EventDayOption[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  const generatedId = useId().replaceAll(":", "");
  const listboxId = `${id}-${generatedId}-options`;
  const rootRef = useRef<HTMLDivElement>(null);
  const selectedIndex = Math.max(0, options.findIndex((option) => option.value === value));
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(selectedIndex);
  const selectedOption = options[selectedIndex];

  useEffect(() => {
    function closeOnOutsideClick(event: PointerEvent) {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        setOpen(false);
      }
    }
    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () => document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, []);

  function selectOption(option: EventDayOption) {
    onChange(option.value);
    setOpen(false);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "Escape") {
      setOpen(false);
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        setActiveIndex(selectedIndex);
        setOpen(true);
      } else {
        const direction = event.key === "ArrowDown" ? 1 : -1;
        setActiveIndex((current) => (current + direction + options.length) % options.length);
      }
      return;
    }
    if (open && event.key === "Enter") {
      event.preventDefault();
      const option = options[activeIndex];
      if (option) selectOption(option);
    }
  }

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        id={id}
        type="button"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-activedescendant={open ? `${listboxId}-${activeIndex}` : undefined}
        onClick={() => {
          setActiveIndex(selectedIndex);
          setOpen((current) => !current);
        }}
        onKeyDown={handleKeyDown}
        className="flex min-h-11 w-full cursor-pointer items-center justify-between rounded-xl border border-warm-border bg-white pl-3.5 pr-0 text-left text-sm text-charcoal transition-colors hover:border-royal-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
      >
        <span className="truncate pr-3 font-medium">{selectedOption?.label ?? "Pilih hari"}</span>
        <span aria-hidden="true" className="flex min-h-11 w-10 shrink-0 items-center justify-center rounded-r-[11px] border-l border-warm-border bg-warm-cream text-royal-navy">
          <svg viewBox="0 0 20 20" fill="none" className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="m5 7.5 5 5 5-5" />
          </svg>
        </span>
      </button>

      {open && (
        <div
          id={listboxId}
          role="listbox"
          aria-label={label}
          className="absolute inset-x-0 top-full z-40 mt-2 max-h-60 space-y-1 overflow-y-auto rounded-xl border border-warm-border bg-soft-ivory p-1.5 shadow-lg"
        >
          {options.map((option, index) => {
            const selected = option.value === value;
            const active = index === activeIndex;
            return (
              <div
                key={option.value}
                id={`${listboxId}-${index}`}
                role="option"
                aria-selected={selected}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => selectOption(option)}
                className={`flex min-h-11 cursor-pointer items-center justify-between rounded-lg px-3 text-sm transition-colors ${active ? "bg-royal-navy text-white" : "text-charcoal hover:bg-warm-cream"}`}
              >
                <span>{option.label}</span>
                {selected && <span aria-hidden="true" className="font-semibold">✓</span>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
