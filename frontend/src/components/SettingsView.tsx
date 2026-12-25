import React, { useEffect, useState } from "react";
import { Brain, Plus, Trash2, Edit3, Check, X, Mic, Server, LogOut } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { CustomSelect } from "./CustomSelect";
import { api } from "../services/api";
import type { LanguageCode, MemoryItem, VoiceHistoryItem } from "../types";

const LANGUAGE_OPTIONS = [
  { value: "auto", label: "Auto-Detect" },
  { value: "en", label: "English" },
  { value: "ta", label: "Tamil" },
  { value: "hi", label: "Hindi" },
  { value: "es", label: "Spanish" },
  { value: "fr", label: "French" },
];

const MEMORY_CATEGORY_OPTIONS = [
  { value: "preference", label: "Preference" },
  { value: "fact", label: "Fact" },
  { value: "project", label: "Project" },
  { value: "goal", label: "Goal" },
  { value: "general", label: "General" },
];

export function SettingsView() {
  const { user, updateUser, logout } = useAuth();
  const { showToast } = useToast();
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [voiceHistory, setVoiceHistory] = useState<VoiceHistoryItem[]>([]);
  const [health, setHealth] = useState<{
    openai_configured: boolean;
    chat_model: string;
    database_backend: string;
  } | null>(null);

  const [newMemText, setNewMemText] = useState("");
  const [newMemCategory, setNewMemCategory] = useState<MemoryItem["category"]>("preference");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const [fullName, setFullName] = useState(user?.full_name || "");

  const loadAll = async () => {
    const [mems, voice, h] = await Promise.all([
      api.listMemories(),
      api.listVoiceHistory(),
      api.health(),
    ]);
    setMemories(mems);
    setVoiceHistory(voice);
    setHealth(h);
  };

  useEffect(() => {
    loadAll().catch(() => {});
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateUser({ full_name: fullName });
    showToast("Profile updated", "success");
  };

  const handleAddMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemText.trim()) return;
    await api.createMemory({ content: newMemText.trim(), category: newMemCategory });
    setNewMemText("");
    setMemories(await api.listMemories());
    showToast("Memory saved", "success");
  };

  const handleSaveMemoryEdit = async (id: string) => {
    if (!editingText.trim()) return;
    await api.updateMemory(id, { content: editingText.trim() });
    setEditingId(null);
    setMemories(await api.listMemories());
    showToast("Memory updated", "success");
  };

  const handleDeleteMemory = async (id: string) => {
    await api.deleteMemory(id);
    setMemories(await api.listMemories());
    showToast("Memory deleted", "info");
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 max-w-4xl mx-auto w-full space-y-6 bg-[#F8F7FF]">
      {health && (
        <div className="rounded-2xl border border-[#E9E6F2] bg-[#FFFFFF] p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2 text-[#27243A]">
            <Server className="w-4 h-4 text-[#6D28D9]" />
            <span>
              Database: <strong className="uppercase">{health.database_backend}</strong> · Model:{" "}
              <strong className="font-mono">{health.chat_model}</strong>
            </span>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full font-medium ${
              health.openai_configured
                ? "bg-[#269B76]/12 text-[#269B76]"
                : "bg-[#D49A43]/15 text-[#9A6B21]"
            }`}
          >
            {health.openai_configured ? "AI API Connected" : "API Key Missing (.env)"}
          </span>
        </div>
      )}

      {/* General & AI Preferences (Light Mode Only — no theme toggle) */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-2xl border border-[#E9E6F2] bg-[#FFFFFF] p-5 space-y-4"
      >
        <h3 className="text-sm font-semibold text-[#27243A]">General & AI Preferences</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-[#65627A] mb-1.5">Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#E9E6F2] bg-[#FFFFFF] text-sm text-[#27243A] focus:outline-none focus:border-[#A78BFA]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#65627A] mb-1.5">Default Language</label>
            <CustomSelect
              value={user?.preferred_language || "auto"}
              onChange={(val) => updateUser({ preferred_language: val as LanguageCode })}
              options={LANGUAGE_OPTIONS}
              ariaLabel="Default Language"
              className="w-full"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#E9E6F2]">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#27243A] cursor-pointer">
            <input
              type="checkbox"
              checked={user?.memory_enabled ?? true}
              onChange={(e) => updateUser({ memory_enabled: e.target.checked })}
              className="rounded accent-[#7C5DFA]"
            />
            Enable Long-Term Memory
          </label>

          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-[#E9E2FF] hover:bg-[#DDD3FF] text-[#27243A] text-xs font-semibold transition"
          >
            Save Profile
          </button>
        </div>
      </form>

      {/* Memory Manager */}
      <div className="rounded-2xl border border-[#E9E6F2] bg-[#FFFFFF] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Brain className="w-4 h-4 text-[#6D28D9]" />
          <h3 className="text-sm font-semibold text-[#27243A]">
            Long-Term Memories ({memories.length})
          </h3>
        </div>

        <form onSubmit={handleAddMemory} className="flex flex-wrap gap-2">
          <CustomSelect
            value={newMemCategory}
            onChange={(val) => setNewMemCategory(val as MemoryItem["category"])}
            options={MEMORY_CATEGORY_OPTIONS}
            ariaLabel="Memory Category"
          />
          <input
            type="text"
            value={newMemText}
            onChange={(e) => setNewMemText(e.target.value)}
            placeholder="Add a memory..."
            className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-[#E9E6F2] bg-[#FFFFFF] text-xs text-[#27243A] placeholder:text-[#858198] focus:outline-none focus:border-[#A78BFA]"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#E9E2FF] hover:bg-[#DDD3FF] text-[#27243A] text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" /> Add
          </button>
        </form>

        <div className="space-y-2 max-h-60 overflow-y-auto">
          {memories.length === 0 ? (
            <p className="text-xs text-[#65627A] text-center py-4">No saved memories yet.</p>
          ) : (
            memories.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[#E9E6F2] bg-[#F5F3FC] text-xs"
              >
                <div className="flex-1 min-w-0">
                  <span className="inline-block px-1.5 py-0.5 rounded bg-[#E9E2FF] text-[#4C3599] uppercase text-[10px] font-semibold mr-2">
                    {m.category}
                  </span>
                  {editingId === m.id ? (
                    <input
                      type="text"
                      value={editingText}
                      onChange={(e) => setEditingText(e.target.value)}
                      className="mt-1 w-full px-2.5 py-1 rounded-lg border border-[#A78BFA] bg-[#FFFFFF] text-[#27243A]"
                    />
                  ) : (
                    <span className="text-[#27243A]">{m.content}</span>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {editingId === m.id ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleSaveMemoryEdit(m.id)}
                        className="p-1.5 text-[#269B76] rounded-lg"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="p-1.5 text-[#65627A] rounded-lg"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(m.id);
                          setEditingText(m.content);
                        }}
                        className="p-1.5 text-[#65627A] hover:text-[#4C3599] rounded-lg"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteMemory(m.id)}
                        className="p-1.5 text-[#65627A] hover:text-[#D85F72] rounded-lg"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Voice History */}
      <div className="rounded-2xl border border-[#E9E6F2] bg-[#FFFFFF] p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Mic className="w-4 h-4 text-[#4C3599]" />
          <h3 className="text-sm font-semibold text-[#27243A]">
            Voice Interaction History ({voiceHistory.length})
          </h3>
        </div>
        {voiceHistory.length === 0 ? (
          <p className="text-xs text-[#65627A] text-center py-4">
            No voice interactions recorded yet.
          </p>
        ) : (
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {voiceHistory.map((v) => (
              <div
                key={v.id}
                className="p-3 rounded-xl border border-[#E9E6F2] bg-[#F5F3FC] text-xs"
              >
                <div className="flex justify-between text-[#858198] mb-1">
                  <span>
                    {v.language.toUpperCase()} · {v.mode}
                  </span>
                  <span>{new Date(v.created_at).toLocaleString()}</span>
                </div>
                <p className="text-[#27243A] font-medium">{v.transcript}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Account Actions */}
      <div className="rounded-2xl border border-[#E9E6F2] bg-[#FFFFFF] p-5 flex items-center justify-between">
        <div>
          <div className="text-sm font-semibold text-[#27243A]">Account</div>
          <div className="text-xs text-[#65627A]">{user?.email}</div>
        </div>
        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#D85F72]/30 bg-[#D85F72]/10 text-[#D85F72] text-xs font-medium"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );
}
