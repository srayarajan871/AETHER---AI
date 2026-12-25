import React, { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  Paperclip,
  Mic,
  MicOff,
  Copy,
  Check,
  RotateCcw,
  Edit3,
  ThumbsUp,
  ThumbsDown,
  Volume2,
  Pause,
  Cpu,
  PanelRightOpen,
  FileText,
  ShieldAlert,
  X,
  Download,
  Upload,
} from "lucide-react";
import { api } from "../services/api";
import { useToast } from "../context/ToastContext";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { CustomSelect } from "./CustomSelect";
import { AetherLogo } from "./AetherIdentity";
import type { InspectorTab } from "./RightPanel";
import type {
  Citation,
  ConversationDetail,
  DocumentItem,
  LanguageCode,
  MemoryRef,
  Message,
  ToolCallRecord,
} from "../types";

interface ChatViewProps {
  conversation: ConversationDetail | null;
  documents: DocumentItem[];
  selectedDocIds: string[];
  onToggleDoc: (id: string) => void;
  onRefreshDocuments: () => Promise<void>;
  onEnsureConversation: () => Promise<string>;
  onReloadConversation: (id: string) => Promise<void>;
  onInspectContext: (
    data: { citations: Citation[]; toolCalls: ToolCallRecord[]; memories: MemoryRef[] },
    tab?: InspectorTab
  ) => void;
  showRightPanel: boolean;
  onToggleRightPanel: () => void;
  selectedModel: string;
  onModelChange: (model: string) => void;
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  pendingPrompt: string | null;
  onConsumePendingPrompt: () => void;
}

const MODEL_OPTIONS = [
  { value: "gemini-3.5-flash-lite", label: "gemini-3.5-flash-lite" },
  { value: "gpt-4o-mini", label: "gpt-4o-mini" },
  { value: "gpt-4o", label: "gpt-4o" },
];

const LANGUAGE_OPTIONS = [
  { value: "auto", label: "Auto Lang" },
  { value: "en", label: "English" },
  { value: "ta", label: "Tamil" },
  { value: "hi", label: "Hindi" },
  { value: "es", label: "Spanish" },
  { value: "fr", label: "French" },
];

const TRANSLATE_OPTIONS = [
  { value: "en", label: "Translate: EN" },
  { value: "ta", label: "Translate: TA" },
  { value: "hi", label: "Translate: HI" },
  { value: "es", label: "Translate: ES" },
  { value: "fr", label: "Translate: FR" },
];

export function ChatView({
  conversation,
  documents,
  selectedDocIds,
  onToggleDoc,
  onRefreshDocuments,
  onEnsureConversation,
  onReloadConversation,
  onInspectContext,
  showRightPanel,
  onToggleRightPanel,
  selectedModel,
  onModelChange,
  language,
  onLanguageChange,
  pendingPrompt,
  onConsumePendingPrompt,
}: ChatViewProps) {
  const { showToast } = useToast();
  const [input, setInput] = useState("");
  const [useAgent, setUseAgent] = useState(true);
  const [streaming, setStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState("");
  const [statusNote, setStatusNote] = useState("");
  const [liveTools, setLiveTools] = useState<ToolCallRecord[]>([]);
  const [pendingConfirmPrompt, setPendingConfirmPrompt] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [translatingId, setTranslatingId] = useState<string | null>(null);
  const [translatedMap, setTranslatedMap] = useState<Record<string, string>>({});
  const [feedbackCommentId, setFeedbackCommentId] = useState<string | null>(null);
  const [feedbackComment, setFeedbackComment] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const lastHandledPromptRef = useRef<string | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [conversation?.messages.length, streamingText]);

  const messages = conversation?.messages || [];
  const activeDocs = documents.filter((d) => selectedDocIds.includes(d.id));

  const uploadSingleFile = async (file: File) => {
    try {
      const uploaded = await api.uploadDocument(file);
      await onRefreshDocuments();
      if (!selectedDocIds.includes(uploaded.id)) {
        onToggleDoc(uploaded.id);
      }
      showToast(`Indexed "${uploaded.original_filename}"`, "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Upload failed", "error");
    }
  };

  const handleSend = async (overrideText?: string, confirmAction = false) => {
    const text = (overrideText ?? input).trim();
    if (!text || streaming) return;

    setInput("");
    setPendingConfirmPrompt(null);
    setStreaming(true);
    setStreamingText("");
    setStatusNote("Thinking...");
    setLiveTools([]);

    try {
      const convId = conversation?.id || (await onEnsureConversation());
      let accCitations: Citation[] = [];
      let accTools: ToolCallRecord[] = [];
      let accMemories: MemoryRef[] = [];

      await api.streamMessage(
        convId,
        {
          message: text,
          document_ids: selectedDocIds,
          language,
          use_agent: useAgent,
          edit_message_id: editingMsgId || undefined,
          confirm_action: confirmAction,
        },
        {
          onStatus: (msg) => setStatusNote(msg),
          onMemories: (mems) => {
            accMemories = mems as MemoryRef[];
            onInspectContext({ citations: accCitations, toolCalls: accTools, memories: accMemories }, "context");
          },
          onCitations: (cits) => {
            accCitations = cits as Citation[];
            onInspectContext({ citations: accCitations, toolCalls: accTools, memories: accMemories }, "sources");
          },
          onToolStart: (tool) => {
            const t = tool as ToolCallRecord;
            setStatusNote(`Executing ${t.name}...`);
            accTools = [...accTools, { ...t, status: "running" }];
            setLiveTools(accTools);
            onInspectContext({ citations: accCitations, toolCalls: accTools, memories: accMemories }, "activity");
          },
          onToolResult: (tool) => {
            const t = tool as ToolCallRecord;
            accTools = accTools.map((x) => (x.id === t.id ? t : x));
            setLiveTools(accTools);
            onInspectContext({ citations: accCitations, toolCalls: accTools, memories: accMemories });
          },
          onToolError: (tool) => {
            const t = tool as ToolCallRecord;
            accTools = accTools.map((x) => (x.id === t.id ? t : x));
            setLiveTools(accTools);
          },
          onConfirmationRequired: () => setPendingConfirmPrompt(text),
          onToken: (delta) => {
            setStatusNote("");
            setStreamingText((prev) => prev + delta);
          },
          onDone: async () => {
            setEditingMsgId(null);
            await onReloadConversation(convId);
          },
          onError: (err) => {
            setStatusNote("");
            showToast(err, "error");
          },
        }
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to send message", "error");
    } finally {
      setStreaming(false);
      setStreamingText("");
    }
  };

  useEffect(() => {
    if (pendingPrompt && !streaming && lastHandledPromptRef.current !== pendingPrompt) {
      lastHandledPromptRef.current = pendingPrompt;
      const p = pendingPrompt;
      onConsumePendingPrompt();
      handleSend(p);
    } else if (!pendingPrompt) {
      lastHandledPromptRef.current = null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPrompt]);

  const handleRegenerate = async () => {
    if (!conversation || streaming) return;
    setStreaming(true);
    setStreamingText("");
    setStatusNote("Regenerating...");
    try {
      await api.regenerateMessage(conversation.id, selectedDocIds, {
        onStatus: (m) => setStatusNote(m),
        onToken: (d) => {
          setStatusNote("");
          setStreamingText((prev) => prev + d);
        },
        onDone: async () => onReloadConversation(conversation.id),
      });
    } finally {
      setStreaming(false);
      setStreamingText("");
    }
  };

  const handleCopy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    showToast("Copied response", "success");
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleExportMarkdown = (msg: Message) => {
    const blob = new Blob([msg.content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `aether-response-${msg.id.slice(0, 8)}.md`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Exported Markdown", "success");
  };

  const handleSpeak = (id: string, text: string) => {
    if (!("speechSynthesis" in window)) {
      showToast("Text-to-speech unavailable in this browser", "error");
      return;
    }
    if (speakingId === id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text.replace(/[#`*]/g, ""));
    const langMap: Record<string, string> = {
      en: "en-US",
      ta: "ta-IN",
      hi: "hi-IN",
      es: "es-ES",
      fr: "fr-FR",
    };
    if (language !== "auto") utterance.lang = langMap[language] || "en-US";
    utterance.onend = () => setSpeakingId(null);
    setSpeakingId(id);
    window.speechSynthesis.speak(utterance);
  };

  const toggleVoiceInput = () => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      showToast("Voice recognition unavailable in this browser", "info");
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
    rec.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      api
        .recordVoiceHistory({
          transcript,
          response_text: "",
          language: language === "auto" ? "en" : language,
          mode: "browser",
        })
        .catch(() => {});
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

  const handleFeedback = async (msgId: string, rating: 1 | -1) => {
    await api.submitFeedback(msgId, rating, feedbackComment || undefined);
    setFeedbackCommentId(rating === -1 ? msgId : null);
    setFeedbackComment("");
    showToast("Feedback saved", "success");
    if (conversation) await onReloadConversation(conversation.id);
  };

  const handleTranslate = async (msg: Message, targetLang: string) => {
    if (!targetLang) return;
    setTranslatingId(msg.id);
    try {
      const res = await api.translateText(msg.content, targetLang);
      setTranslatedMap((prev) => ({ ...prev, [msg.id]: res.translated_text }));
      showToast("Translated", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Translation failed", "error");
    } finally {
      setTranslatingId(null);
    }
  };

  return (
    <div
      className="relative flex-1 flex flex-col h-full overflow-hidden bg-[#F8F7FF]"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={async (e) => {
        e.preventDefault();
        setIsDragging(false);
        const f = e.dataTransfer.files?.[0];
        if (f) await uploadSingleFile(f);
      }}
    >
      {isDragging && (
        <div className="absolute inset-0 z-50 bg-[#F8F7FF]/90 backdrop-blur-sm border-2 border-dashed border-[#A78BFA] m-4 rounded-2xl flex flex-col items-center justify-center gap-2 pointer-events-none">
          <Upload className="w-8 h-8 text-[#6D28D9]" />
          <p className="text-sm font-medium text-[#27243A]">
            Drop PDF, DOCX, or TXT to index & attach
          </p>
        </div>
      )}

      {/* Top Bar */}
      <header className="h-14 px-4 sm:px-6 border-b border-[#E9E6F2] bg-[#FFFFFF]/85 backdrop-blur-md flex items-center justify-between gap-3 shrink-0 z-20">
        <div className="flex items-center gap-2.5 min-w-0 pl-10 lg:pl-0">
          <h2 className="text-sm font-medium text-[#27243A] truncate">
            {conversation?.title || "New Conversation"}
          </h2>
          {activeDocs.length > 0 && (
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#E9E2FF] text-[#3F2A87] text-[11px] font-medium shrink-0">
              <FileText className="w-3 h-3" /> {activeDocs.length} doc{activeDocs.length > 1 ? "s" : ""}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden md:block">
            <CustomSelect
              value={selectedModel}
              onChange={onModelChange}
              options={MODEL_OPTIONS}
              ariaLabel="Model selector"
              mono
              menuAlign="right"
            />
          </div>

          <CustomSelect
            value={language}
            onChange={(val) => onLanguageChange(val as LanguageCode)}
            options={LANGUAGE_OPTIONS}
            ariaLabel="Language selector"
            menuAlign="right"
          />

          <button
            type="button"
            onClick={() => setUseAgent((v) => !v)}
            aria-label={`Toggle AI Agent (${useAgent ? "On" : "Off"})`}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-medium whitespace-nowrap shrink-0 transition ${
              useAgent
                ? "border-[#C7C9FF] bg-[#E9E2FF] text-[#3F2A87]"
                : "border-[#E9E6F2] bg-[#FFFFFF] text-[#65627A]"
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Agent {useAgent ? "On" : "Off"}</span>
          </button>

          {!showRightPanel && (
            <button
              type="button"
              onClick={onToggleRightPanel}
              className="p-1.5 rounded-xl border border-[#E9E6F2] bg-[#FFFFFF] text-[#65627A] hover:text-[#27243A] hover:bg-[#F5F3FC] transition"
              title="Open Context Inspector"
            >
              <PanelRightOpen className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* Scrollable Message History */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
        {messages.length === 0 && !streaming ? (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-[#FFFFFF] border border-[#E9E6F2] flex items-center justify-center shadow-xs">
              <AetherLogo className="w-6 h-6" />
            </div>
            <h3 className="text-base font-semibold text-[#27243A]">Start a conversation</h3>
            <p className="text-xs text-[#65627A]">
              Type a message below, attach a PDF/DOCX/TXT, or use voice input.
            </p>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto space-y-6">
            {messages.map((msg, idx) => {
              const isUser = msg.role === "user";
              const isLastAssistant = !isUser && idx === messages.length - 1;
              return (
                <div
                  key={msg.id}
                  className={`flex animate-fade-in-up ${isUser ? "justify-end" : "justify-start"}`}
                >
                  {isUser ? (
                    <div className="max-w-[78%] rounded-2xl px-4 py-3 bg-[#E9E2FF] border border-[#C7C9FF]/60 text-[#27243A] space-y-1.5">
                      <p className="text-sm whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMsgId(msg.id);
                            setInput(msg.content);
                          }}
                          className="text-[11px] text-[#65627A] hover:text-[#27243A] inline-flex items-center gap-1"
                        >
                          <Edit3 className="w-3 h-3" /> Edit
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="w-full rounded-2xl px-5 py-4 bg-[#FFFFFF] border border-[#E9E6F2] shadow-[0_2px_12px_rgba(39,36,58,0.03)] space-y-3">
                      <MarkdownRenderer content={translatedMap[msg.id] || msg.content} />

                      {msg.citations.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {msg.citations.map((c, i) => (
                            <button
                              key={`${c.document_id}-${c.chunk_index}-${i}`}
                              type="button"
                              onClick={() =>
                                onInspectContext(
                                  {
                                    citations: msg.citations,
                                    toolCalls: msg.tool_calls,
                                    memories: msg.memories_used,
                                  },
                                  "sources"
                                )
                              }
                              className="px-2.5 py-1 rounded-lg bg-[#DCEBFF] text-[#1E447A] text-[11px] font-medium hover:bg-[#CBE0FF] transition"
                            >
                              [{i + 1}] {c.document_name} · p.{c.page_number}
                            </button>
                          ))}
                        </div>
                      )}

                      {msg.tool_calls.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {msg.tool_calls.map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() =>
                                onInspectContext(
                                  {
                                    citations: msg.citations,
                                    toolCalls: msg.tool_calls,
                                    memories: msg.memories_used,
                                  },
                                  "activity"
                                )
                              }
                              className="px-2.5 py-1 rounded-lg bg-[#F5F3FC] border border-[#E9E6F2] text-[#4C3599] text-[11px] font-mono"
                            >
                              {t.name} ({t.status})
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#E9E6F2] text-xs text-[#65627A]">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleCopy(msg.id, msg.content)}
                            className="p-1.5 rounded-lg hover:bg-[#F0EEFA] hover:text-[#27243A] transition"
                            title="Copy"
                          >
                            {copiedId === msg.id ? (
                              <Check className="w-3.5 h-3.5 text-[#269B76]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSpeak(msg.id, msg.content)}
                            className="p-1.5 rounded-lg hover:bg-[#F0EEFA] hover:text-[#27243A] transition"
                            title="Read aloud"
                          >
                            {speakingId === msg.id ? (
                              <Pause className="w-3.5 h-3.5 text-[#6D28D9]" />
                            ) : (
                              <Volume2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleExportMarkdown(msg)}
                            className="p-1.5 rounded-lg hover:bg-[#F0EEFA] hover:text-[#27243A] transition"
                            title="Export Markdown"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          {isLastAssistant && (
                            <button
                              type="button"
                              onClick={handleRegenerate}
                              className="p-1.5 rounded-lg hover:bg-[#F0EEFA] hover:text-[#27243A] transition"
                              title="Regenerate"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          )}

                          <CustomSelect
                            value=""
                            placeholder={translatingId === msg.id ? "Translating..." : "Translate"}
                            disabled={translatingId === msg.id}
                            onChange={(val) => handleTranslate(msg, val)}
                            options={TRANSLATE_OPTIONS}
                            ariaLabel="Translate response"
                            menuDirection="up"
                          />
                        </div>

                        <div className="flex items-center gap-1">
                          {msg.latency_ms > 0 && (
                            <span className="text-[11px] font-mono text-[#858198] mr-1.5">
                              {msg.latency_ms}ms
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleFeedback(msg.id, 1)}
                            className={`p-1.5 rounded-lg hover:bg-[#F0EEFA] ${
                              msg.feedback_rating === 1 ? "text-[#269B76]" : ""
                            }`}
                            title="Like"
                          >
                            <ThumbsUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleFeedback(msg.id, -1)}
                            className={`p-1.5 rounded-lg hover:bg-[#F0EEFA] ${
                              msg.feedback_rating === -1 ? "text-[#D85F72]" : ""
                            }`}
                            title="Dislike"
                          >
                            <ThumbsDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {feedbackCommentId === msg.id && (
                        <div className="flex gap-2 pt-1">
                          <input
                            type="text"
                            value={feedbackComment}
                            onChange={(e) => setFeedbackComment(e.target.value)}
                            placeholder="Optional feedback..."
                            className="flex-1 px-3 py-1.5 rounded-xl border border-[#E9E6F2] bg-[#FFFFFF] text-xs text-[#27243A] placeholder:text-[#858198] focus:outline-none focus:border-[#A78BFA]"
                          />
                          <button
                            type="button"
                            onClick={() => handleFeedback(msg.id, -1)}
                            className="px-3 py-1.5 rounded-xl bg-[#E9E2FF] text-[#27243A] font-semibold text-xs"
                          >
                            Submit
                          </button>
                        </div>
                      )}

                      {isLastAssistant && msg.follow_ups.length > 0 && !streaming && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {msg.follow_ups.map((fq) => (
                            <button
                              key={fq}
                              type="button"
                              onClick={() => handleSend(fq)}
                              className="px-3 py-1.5 rounded-xl border border-[#E9E6F2] bg-[#F5F3FC] text-[11px] text-[#65627A] hover:bg-[#E9E2FF] hover:text-[#27243A] transition"
                            >
                              {fq}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {streaming && (
              <div className="flex justify-start animate-fade-in-up">
                <div className="w-full rounded-2xl px-5 py-4 bg-[#FFFFFF] border border-[#E9E6F2] space-y-2.5">
                  {statusNote && (
                    <div className="flex items-center gap-2.5 text-xs text-[#5B44B8]">
                      <div className="flex gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#A78BFA] typing-dot" />
                        <span className="w-1.5 h-1.5 rounded-full bg-[#A78BFA] typing-dot" />
                        <span className="w-1.5 h-1.5 rounded-full bg-[#A78BFA] typing-dot" />
                      </div>
                      <span>{statusNote}</span>
                    </div>
                  )}
                  {liveTools.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {liveTools.map((t) => (
                        <span
                          key={t.id}
                          className="px-2.5 py-1 rounded-lg bg-[#F5F3FC] text-[#4C3599] text-[11px] font-mono"
                        >
                          {t.name}: {t.status}
                        </span>
                      ))}
                    </div>
                  )}
                  {streamingText && <MarkdownRenderer content={streamingText} />}
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Confirmation Banner */}
      {pendingConfirmPrompt && (
        <div className="max-w-3xl mx-auto w-full px-4 mb-2">
          <div className="rounded-xl border border-[#D49A43]/40 bg-[#FFF8EB] px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-[#7D5313]">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>Agent requested confirmation before saving to your Knowledge Base.</span>
            </div>
            <button
              type="button"
              onClick={() => handleSend(pendingConfirmPrompt, true)}
              className="px-3 py-1.5 rounded-lg bg-[#D49A43] text-white font-semibold shrink-0"
            >
              Confirm
            </button>
          </div>
        </div>
      )}

      {/* Persistent Sticky Bottom Composer */}
      <div className="px-4 sm:px-6 pb-4 pt-2 border-t border-[#E9E6F2] bg-[#FFFFFF]/80 backdrop-blur-md">
        <div className="max-w-3xl mx-auto">
          {editingMsgId && (
            <div className="flex items-center justify-between text-xs text-[#5B44B8] mb-1.5 px-1">
              <span>Editing earlier prompt</span>
              <button type="button" onClick={() => setEditingMsgId(null)} className="underline">
                Cancel
              </button>
            </div>
          )}

          {activeDocs.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-2">
              {activeDocs.map((doc) => (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => onToggleDoc(doc.id)}
                  className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] border border-[#C7C9FF] bg-[#E9E2FF] text-[#3F2A87] font-medium"
                >
                  <FileText className="w-3 h-3" />
                  <span>{doc.original_filename}</span>
                  <X className="w-3 h-3" />
                </button>
              ))}
            </div>
          )}

          <div className="rounded-2xl border border-[#E9E6F2] bg-[#FFFFFF] p-2.5 flex items-end gap-2 shadow-[0_6px_20px_rgba(39,36,58,0.05)] focus-within:border-[#A78BFA] focus-within:ring-2 focus-within:ring-[#E9E2FF] transition">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) await uploadSingleFile(f);
                if (fileInputRef.current) fileInputRef.current.value = "";
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="p-2 rounded-xl text-[#65627A] hover:text-[#27243A] hover:bg-[#F0EEFA] transition"
              title="Attach PDF, DOCX, or TXT"
            >
              <Paperclip className="w-4 h-4" />
            </button>

            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Message AETHER..."
              className="flex-1 bg-transparent resize-none py-2 px-1 text-sm text-[#27243A] placeholder:text-[#858198] focus:outline-none max-h-40"
            />

            <button
              type="button"
              onClick={toggleVoiceInput}
              className={`p-2 rounded-xl transition ${
                listening
                  ? "bg-[#D85F72] text-white animate-pulse"
                  : "text-[#65627A] hover:text-[#27243A] hover:bg-[#F0EEFA]"
              }`}
              title="Voice input"
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            <button
              type="button"
              disabled={streaming || !input.trim()}
              onClick={() => handleSend()}
              className="h-9 w-9 rounded-xl aether-pastel-gradient hover:opacity-90 disabled:opacity-40 text-[#27243A] flex items-center justify-center transition"
              title="Send (Enter)"
            >
              <ArrowUp className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
