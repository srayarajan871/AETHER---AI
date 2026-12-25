import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface CustomSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  menuAlign?: "left" | "right";
  menuDirection?: "down" | "up";
  disabled?: boolean;
  mono?: boolean;
}

export function CustomSelect({
  value,
  onChange,
  options,
  placeholder = "Select...",
  ariaLabel,
  className = "",
  menuAlign = "left",
  menuDirection = "down",
  disabled = false,
  mono = false,
}: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find((o) => o.value === value);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => !disabled && setOpen((v) => !v)}
        className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl border border-[#E9E6F2] bg-[#FFFFFF] hover:bg-[#F5F3FC] text-xs text-[#27243A] transition focus:outline-none focus:border-[#A78BFA] disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap ${
          mono ? "font-mono" : ""
        }`}
      >
        <span className={selectedOption ? "text-[#27243A]" : "text-[#858198]"}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[#65627A] shrink-0 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={ariaLabel}
          className={`absolute z-50 min-w-[180px] w-max max-w-[260px] rounded-xl border border-[#E9E6F2] bg-[#FFFFFF] shadow-[0_12px_32px_rgba(39,36,58,0.1)] py-1.5 animate-fade-in-up ${
            menuAlign === "right" ? "right-0" : "left-0"
          } ${menuDirection === "up" ? "bottom-full mb-1.5" : "top-full mt-1.5"}`}
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <li key={opt.value} role="option" aria-selected={isSelected}>
                <button
                  type="button"
                  disabled={opt.disabled}
                  onClick={() => {
                    if (opt.disabled) return;
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs text-left transition ${
                    mono ? "font-mono" : ""
                  } ${
                    opt.disabled
                      ? "text-[#858198] cursor-not-allowed"
                      : isSelected
                      ? "bg-[#E9E2FF] text-[#27243A] font-medium"
                      : "text-[#27243A] hover:bg-[#F0EEFA]"
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {isSelected && <Check className="w-3.5 h-3.5 text-[#6D28D9] shrink-0" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
