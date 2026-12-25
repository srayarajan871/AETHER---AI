import React, { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  Paperclip,
  Mic,
  MicOff,
  Database,
  Cpu,
  Search,
  FileText,
  FileSpreadsheet,
  MessageSquare,
  ArrowRight,
  X,
} from "lucide-react";
import { useToast } from "../context/ToastContext";
import { AetherOrb } from "./AetherIdentity";
import { CustomSelect } from "./CustomSelect";
import type { Conversation, DocumentItem, LanguageCode } from "../types";
import type { NavSection } from "./Sidebar";

interface HomeViewProps {
  conversations: Conversation[];
  documents: DocumentItem[];
  selectedDocIds: string[];
  onToggleDoc: (id: string) => void;
  onUploadFile: (file: File) => Promise<void>;
  onLaunchPrompt: (prompt: string) => void;
  onSelectConversation: (id: string) => void;
  onNavigate: (section: NavSection) => void;
  language: LanguageCode;
  selectedModel: string;
  onModelChange: (model: string) => void;
}

const MODEL_OPTIONS = [
  { value: "gemini-3.5-flash-lite", label: "gemini-3.5-flash-lite" },
  { value: "gpt-4o-mini", label: "gpt-4o-mini" },
  { value: "gpt-4o", label: "gpt-4o" },
];

export function HomeView({
  conversations,
  documents,
  selectedDocIds,
  onToggleDoc,
  onUploadFile,
  onLaunchPrompt,
  onSelectConversation,
  onNavigate,
  language,
  selectedModel,
  onModelChange,
}: HomeViewProps) {
  const { showToast } = useToast();
  const [prompt, setPrompt] = useState("");
  const [uploading, setUploading] = useState(false);
  const [listening, setListening] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [prompt]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!prompt.trim() || uploading) return;
    onLaunchPrompt(prompt.trim());
    setPrompt("");
  };

  const toggleVoice = () => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      showToast("Voice input unavailable in this browser. Type your message instead.", "info");
      return;
    }
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const rec = new SpeechRec();
    const langMap: Record<string, string> = {
      auto: "en-US",
      en: "en-US",
      ta: "ta-IN",
      hi: "hi-IN",
      es: "es-ES",
      fr: "fr-FR",
    };
    rec.lang = langMap[language] || "en-US";
    rec.onresult = (ev: any) => {
      const transcript = ev.results[0][0].transcript;
      setPrompt((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };
    rec.onerror = () => {
      showToast("Microphone unavailable", "error");
      setListening(false);
    };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const shortcuts = [
    {
      label: "Research a topic",
      sub: "Web & synthesis",
      icon: Search,
      bg: "bg-[#F5F3FC] hover:bg-[#E9E2FF]/70",
      iconColor: "text-[#5B44B8]",
      onClick: () => onLaunchPrompt("Research modern RAG evaluation metrics and summarize key best practices."),
    },
    {
      label: "Analyze documents",
      sub: "Cited PDF insights",
      icon: FileText,
      bg: "bg-[#DCEBFF]/60 hover:bg-[#DCEBFF]",
      iconColor: "text-[#2E5D9F]",
      onClick: () => onLaunchPrompt("Analyze my active documents and extract key findings with page citations."),
    },
    {
      label: "Generate reports",
      sub: "Structured Markdown",
      icon: FileSpreadsheet,
      bg: "bg-[#F5F3FC] hover:bg-[#E9E2FF]/70",
      iconColor: "text-[#5B44B8]",
      onClick: () => onLaunchPrompt("Generate a structured executive report summarizing our workspace context."),
    },
    {
      label: "Explore knowledge",
      sub: "Manage sources",
      icon: Database,
      bg: "bg-[#DCEBFF]/60 hover:bg-[#DCEBFF]",
      iconColor: "text-[#2E5D9F]",
      onClick: () => onNavigate("knowledge"),
    },
    {
      label: "Perform a calculation",
      sub: "Agent math tool",
      icon: Cpu,
      bg: "bg-[#F5F3FC] hover:bg-[#E9E2FF]/70",
      iconColor: "text-[#5B44B8]",
      onClick: () => onLaunchPrompt("Calculate (2450 * 1.18) + sqrt(1024) using the calculator tool."),
    },
  ];

  const activeDocs = documents.filter((d) => selectedDocIds.includes(d.id));

  return (
    <div className="relative flex-1 h-full overflow-y-auto bg-[#F8F7FF]">
      {/* Soft Lavender & Powder-Blue Ambient Gradients */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_65%_45%_at_50%_15%,rgba(233,226,255,0.85),rgba(220,235,255,0.45)_50%,transparent_80%)]"
      />

      <div className="relative min-h-full max-w-4xl mx-auto px-5 sm:px-8 py-10 flex flex-col justify-center gap-9">
        {/* Hero Identity */}
        <section className="text-center space-y-5 animate-fade-in-up">
          <AetherOrb />
          <div className="space-y-2.5">
            <h1 className="text-3xl sm:text-[40px] font-semibold tracking-tight leading-tight text-[#27243A]">
              Think beyond the ordinary.
            </h1>
            <p className="text-sm sm:text-[15px] text-[#65627A] max-w-xl mx-auto leading-relaxed">
              Your intelligent workspace for conversations, knowledge, and autonomous AI.
            </p>
          </div>
        </section>

        {/* Central White Chat Composer */}
        <section className="space-y-4 animate-fade-in-up">
          {activeDocs.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {activeDocs.map((doc) => (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => onToggleDoc(doc.id)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#E9E2FF] text-[#3F2A87] text-[11px] font-medium hover:bg-[#DDD3FF] transition"
                >
                  <FileText className="w-3 h-3" />
                  <span className="max-w-[200px] truncate">{doc.original_filename}</span>
                  <X className="w-3 h-3" />
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="rounded-3xl border border-[#E9E6F2] bg-[#FFFFFF] shadow-[0_12px_36px_rgba(39,36,58,0.06)] focus-within:border-[#A78BFA] focus-within:ring-4 focus-within:ring-[#E9E2FF]/70 transition-all duration-200"
          >
            <div className="px-5 pt-4 pb-2">
              <textarea
                ref={textareaRef}
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSubmit();
                  }
                }}
                placeholder="Ask anything, explore ideas, or give AETHER a task..."
                className="w-full bg-transparent resize-none text-[14.5px] text-[#27243A] placeholder:text-[#858198] focus:outline-none leading-relaxed max-h-44"
              />
            </div>

            <div className="px-4 pb-3.5 pt-1 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <input
                  ref={fileRef}
                  type="file"
                  accept=".pdf,.docx,.txt"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setUploading(true);
                      try {
                        await onUploadFile(f);
                      } finally {
                        setUploading(false);
                      }
                    }
                    if (fileRef.current) fileRef.current.value = "";
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileRef.current?.click()}
                  className="p-2 rounded-xl text-[#65627A] hover:text-[#27243A] hover:bg-[#F0EEFA] transition disabled:opacity-50"
                  title="Attach PDF, DOCX, or TXT"
                >
                  <Paperclip className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={toggleVoice}
                  className={`p-2 rounded-xl transition ${
                    listening
                      ? "bg-[#D85F72] text-white animate-pulse"
                      : "text-[#65627A] hover:text-[#27243A] hover:bg-[#F0EEFA]"
                  }`}
                  title="Voice input"
                >
                  {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>

                <CustomSelect
                  value={selectedModel}
                  onChange={onModelChange}
                  options={MODEL_OPTIONS}
                  ariaLabel="Select AI Model"
                  mono
                  menuDirection="up"
                />
              </div>

              <div className="flex items-center gap-3">
                <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] text-[#858198]">
                  <kbd className="px-1.5 py-0.5 rounded-md bg-[#F5F3FC] border border-[#E9E6F2] text-[10px] font-mono text-[#65627A]">
                    Enter
                  </kbd>
                  <span>to send</span>
                </span>
                <button
                  type="submit"
                  disabled={!prompt.trim() || uploading}
                  className="h-9 w-9 rounded-xl aether-pastel-gradient hover:opacity-90 disabled:opacity-40 text-[#27243A] flex items-center justify-center transition shadow-xs"
                  title="Send"
                >
                  <ArrowUp className="w-4 h-4 stroke-[2.5]" />
                </button>
              </div>
            </div>
          </form>

          {/* Pastel Suggestion Chips */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 pt-1">
            {shortcuts.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={item.onClick}
                  className={`group rounded-2xl border border-[#E9E6F2] ${item.bg} p-3 text-left transition-all duration-150`}
                >
                  <Icon className={`w-4 h-4 ${item.iconColor} mb-2 transition-transform group-hover:scale-110`} />
                  <div className="text-[12px] font-medium text-[#27243A] leading-snug">
                    {item.label}
                  </div>
                  <div className="text-[10.5px] text-[#65627A] mt-0.5">{item.sub}</div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Pick up where you left off */}
        {conversations.length > 0 && (
          <section className="space-y-2.5 pt-1">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#858198] px-1">
              Pick up where you left off
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {conversations.slice(0, 4).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onSelectConversation(c.id)}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#FFFFFF] hover:bg-[#F5F3FC] border border-[#E9E6F2] text-left transition group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <MessageSquare className="w-3.5 h-3.5 text-[#6D28D9] shrink-0" />
                    <span className="text-xs font-medium text-[#27243A] truncate">
                      {c.title}
                    </span>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-[#858198] group-hover:text-[#6D28D9] shrink-0 transition" />
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
