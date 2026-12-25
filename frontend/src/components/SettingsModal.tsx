import { X } from "lucide-react";
import { SettingsView } from "./SettingsView";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#27243A]/25 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl max-h-[86vh] rounded-2xl border border-[#E9E6F2] bg-[#F8F7FF] shadow-2xl flex flex-col overflow-hidden animate-fade-in-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-12 px-5 border-b border-[#E9E6F2] bg-[#FFFFFF] flex items-center justify-between shrink-0">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#65627A]">
            Settings & Profile
          </span>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#65627A] hover:text-[#27243A] hover:bg-[#F0EEFA]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">
          <SettingsView />
        </div>
      </div>
    </div>
  );
}
