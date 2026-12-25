import { useState } from "react";
import {
  BookOpen,
  Brain,
  Cpu,
  CheckCircle2,
  AlertCircle,
  Loader2,
  FileText,
  PanelRightClose,
} from "lucide-react";
import type { Citation, DocumentItem, MemoryRef, ToolCallRecord } from "../types";

export type InspectorTab = "sources" | "activity" | "context";

interface RightPanelProps {
  citations: Citation[];
  toolCalls: ToolCallRecord[];
  memories: MemoryRef[];
  activeDocuments: DocumentItem[];
  activeTab: InspectorTab;
  onTabChange: (tab: InspectorTab) => void;
  onClose: () => void;
  modelLabel: string;
  languageLabel: string;
}

export function RightPanel({
  citations,
  toolCalls,
  memories,
  activeDocuments,
  activeTab,
  onTabChange,
  onClose,
  modelLabel,
  languageLabel,
}: RightPanelProps) {
  const [expandedToolId, setExpandedToolId] = useState<string | null>(null);

  const tabs: { id: InspectorTab; label: string; count: number; icon: typeof BookOpen }[] = [
    { id: "sources", label: "Sources", count: citations.length + activeDocuments.length, icon: BookOpen },
    { id: "activity", label: "Activity", count: toolCalls.length, icon: Cpu },
    { id: "context", label: "Context", count: memories.length, icon: Brain },
  ];

  return (
    <aside
      aria-label="Context Inspector"
      className="w-80 xl:w-96 border-l border-[#E9E6F2] bg-[#F5F3FC] flex flex-col h-full overflow-hidden"
    >
      <div className="h-14 px-4 border-b border-[#E9E6F2] bg-[#FFFFFF] flex items-center justify-between shrink-0">
        <span className="text-xs font-semibold tracking-wide text-[#27243A]">
          Context Inspector
        </span>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-[#65627A] hover:text-[#27243A] hover:bg-[#F0EEFA] transition"
          title="Close inspector"
        >
          <PanelRightClose className="w-4 h-4" />
        </button>
      </div>

      <div className="px-3 pt-3 pb-2 border-b border-[#E9E6F2] flex gap-1 shrink-0">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onTabChange(t.id)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-medium transition ${
                active
                  ? "bg-[#E9E2FF] text-[#3F2A87]"
                  : "text-[#65627A] hover:text-[#27243A] hover:bg-[#FFFFFF]/70"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
              {t.count > 0 && (
                <span className="px-1.5 rounded-full bg-[#FFFFFF] text-[10px] font-mono text-[#27243A]">
                  {t.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {activeTab === "sources" && (
          <>
            {activeDocuments.length > 0 && (
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#858198]">
                  Active Documents
                </div>
                {activeDocuments.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-[#E9E6F2] bg-[#FFFFFF] text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-3.5 h-3.5 text-[#5B44B8] shrink-0" />
                      <span className="truncate font-medium text-[#27243A]">
                        {doc.original_filename}
                      </span>
                    </div>
                    <span className="text-[10px] text-[#858198] shrink-0">
                      {doc.page_count}p
                    </span>
                  </div>
                ))}
              </div>
            )}

            {citations.length > 0 ? (
              <div className="space-y-2.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#858198]">
                  Citations
                </div>
                {citations.map((c, idx) => (
                  <div
                    key={`${c.document_id}-${c.chunk_index}-${idx}`}
                    className="rounded-xl border border-[#E9E6F2] bg-[#FFFFFF] p-3 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#3F2A87] truncate">
                        [{idx + 1}] {c.document_name}
                      </span>
                      <span className="shrink-0 px-1.5 py-0.5 rounded bg-[#DCEBFF] text-[#1E447A] font-mono text-[10px]">
                        p.{c.page_number}
                      </span>
                    </div>
                    <p className="text-[#65627A] leading-relaxed line-clamp-4">
                      {c.excerpt}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              activeDocuments.length === 0 && (
                <div className="text-center py-12 px-4">
                  <BookOpen className="w-8 h-8 text-[#858198] mx-auto mb-2.5" />
                  <p className="text-xs font-medium text-[#27243A]">No active sources</p>
                  <p className="text-[11px] text-[#65627A] mt-1">
                    Attach documents to see page-level citations and excerpts here.
                  </p>
                </div>
              )
            )}
          </>
        )}

        {activeTab === "activity" && (
          <>
            {toolCalls.length > 0 ? (
              <div className="space-y-2.5">
                {toolCalls.map((t) => {
                  const isExpanded = expandedToolId === t.id;
                  return (
                    <div
                      key={t.id}
                      className="rounded-xl border border-[#E9E6F2] bg-[#FFFFFF] p-3 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => setExpandedToolId(isExpanded ? null : t.id)}
                        className="w-full flex items-center justify-between gap-2 text-left"
                      >
                        <span className="font-mono font-semibold text-[#27243A]">
                          {t.name}
                        </span>
                        {t.status === "running" ? (
                          <span className="inline-flex items-center gap-1 text-[#5B44B8]">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Running
                          </span>
                        ) : t.status === "error" ? (
                          <span className="inline-flex items-center gap-1 text-[#D85F72]">
                            <AlertCircle className="w-3.5 h-3.5" /> Error
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[#269B76]">
                            <CheckCircle2 className="w-3.5 h-3.5" /> {t.status}
                          </span>
                        )}
                      </button>
                      {(isExpanded || t.status === "error") && (
                        <pre className="mt-2.5 text-[11px] font-mono text-[#27243A] bg-[#F5F3FC] border border-[#E9E6F2] p-2.5 rounded-lg overflow-x-auto">
                          {JSON.stringify(t.result || t.error || t.arguments, null, 2)}
                        </pre>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-12 px-4">
                <Cpu className="w-8 h-8 text-[#858198] mx-auto mb-2.5" />
                <p className="text-xs font-medium text-[#27243A]">No tool activity</p>
                <p className="text-[11px] text-[#65627A] mt-1">
                  Tool calls made by the AI Agent appear here with live status.
                </p>
              </div>
            )}
          </>
        )}

        {activeTab === "context" && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#E9E6F2] bg-[#FFFFFF] p-3 text-xs space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#858198]">
                Session Context
              </div>
              <div className="flex justify-between">
                <span className="text-[#65627A]">Model</span>
                <span className="font-mono text-[#3F2A87]">{modelLabel}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#65627A]">Language</span>
                <span className="text-[#27243A]">{languageLabel}</span>
              </div>
            </div>

            {memories.length > 0 ? (
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#858198]">
                  Recalled Memories
                </div>
                {memories.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl border border-[#E9E6F2] bg-[#FFFFFF] p-3 text-xs"
                  >
                    <span className="inline-block px-1.5 py-0.5 rounded bg-[#E9E2FF] text-[#3F2A87] uppercase text-[10px] font-semibold mb-1">
                      {m.category}
                    </span>
                    <p className="text-[#27243A] leading-relaxed">{m.content}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 px-4">
                <Brain className="w-8 h-8 text-[#858198] mx-auto mb-2.5" />
                <p className="text-xs font-medium text-[#27243A]">No memories recalled</p>
                <p className="text-[11px] text-[#65627A] mt-1">
                  Long-term memories recalled for this turn appear here.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
