import { useMemo, useRef, useState } from "react";
import {
  Home,
  MessageSquarePlus,
  Search,
  Database,
  BarChart3,
  Settings,
  LogOut,
  Trash2,
  Edit2,
  Check,
  PanelLeftClose,
  PanelLeftOpen,
  MoreHorizontal,
} from "lucide-react";
import { AetherLogo } from "./AetherIdentity";
import type { Conversation, User } from "../types";

export type NavSection = "home" | "chat" | "knowledge" | "insights";

interface SidebarProps {
  user: User | null;
  onOpenSettings: () => void;
  onLogout: () => void;
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  onNewChat: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  conversations: Conversation[];
  activeConvId: string | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectConversation: (id: string) => void;
  onRenameConversation: (id: string, title: string) => Promise<void>;
  onDeleteConversation: (id: string) => Promise<void>;
  totalTokensUsed?: number;
}

function groupConversations(conversations: Conversation[]) {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 86400000;
  const startOf7Days = startOfToday - 7 * 86400000;

  const groups: { label: string; items: Conversation[] }[] = [
    { label: "Today", items: [] },
    { label: "Yesterday", items: [] },
    { label: "Previous 7 Days", items: [] },
    { label: "Older", items: [] },
  ];

  for (const conv of conversations) {
    const raw = conv.updated_at || conv.created_at;
    const iso = raw.endsWith("Z") || raw.includes("+") ? raw : `${raw}Z`;
    const ts = new Date(iso).getTime();
    if (ts >= startOfToday) groups[0].items.push(conv);
    else if (ts >= startOfYesterday) groups[1].items.push(conv);
    else if (ts >= startOf7Days) groups[2].items.push(conv);
    else groups[3].items.push(conv);
  }
  return groups.filter((g) => g.items.length > 0);
}

export function Sidebar({
  user,
  onOpenSettings,
  onLogout,
  activeSection,
  onSelectSection,
  onNewChat,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  conversations,
  activeConvId,
  searchQuery,
  onSearchChange,
  onSelectConversation,
  onRenameConversation,
  onDeleteConversation,
  totalTokensUsed,
}: SidebarProps) {
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  const [menuId, setMenuId] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const grouped = useMemo(() => groupConversations(conversations), [conversations]);

  const handleRenameSubmit = async (id: string) => {
    if (!renameText.trim()) return;
    await onRenameConversation(id, renameText.trim());
    setRenamingId(null);
  };

  const navItems: {
    id: string;
    label: string;
    icon: typeof Home;
    active: boolean;
    onClick: () => void;
  }[] = [
    {
      id: "home",
      label: "Home",
      icon: Home,
      active: activeSection === "home",
      onClick: () => {
        onSelectSection("home");
        onCloseMobile();
      },
    },
    {
      id: "new_chat",
      label: "New Chat",
      icon: MessageSquarePlus,
      active: activeSection === "chat" && !activeConvId,
      onClick: () => {
        onNewChat();
        onCloseMobile();
      },
    },
    {
      id: "knowledge",
      label: "Knowledge Base",
      icon: Database,
      active: activeSection === "knowledge",
      onClick: () => {
        onSelectSection("knowledge");
        onCloseMobile();
      },
    },
    {
      id: "insights",
      label: "Insights",
      icon: BarChart3,
      active: activeSection === "insights",
      onClick: () => {
        onSelectSection("insights");
        onCloseMobile();
      },
    },
  ];

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#27243A]/20 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        aria-label="Primary Sidebar"
        className={`fixed lg:static inset-y-0 left-0 z-40 flex-col border-r border-[#E9E6F2] bg-[#F0EEFA] transition-all duration-200 ease-out shrink-0 ${
          collapsed ? "lg:w-[70px]" : "lg:w-[260px]"
        } w-[260px] ${mobileOpen ? "flex translate-x-0" : "hidden lg:flex lg:translate-x-0"}`}
      >
        {/* Top Brand Header */}
        <div className="h-16 px-4 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-xl bg-[#FFFFFF] border border-[#E9E6F2] flex items-center justify-center shrink-0 shadow-xs">
              <AetherLogo className="w-5 h-5" />
            </div>
            {!collapsed && (
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[14px] font-semibold tracking-tight text-[#27243A] truncate">
                  AETHER
                </span>
                <span className="px-1.5 py-0.5 rounded-md text-[9px] font-semibold tracking-wider bg-[#E9E2FF] text-[#4C3599]">
                  AI
                </span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden lg:inline-flex p-1.5 rounded-lg text-[#65627A] hover:text-[#27243A] hover:bg-[#FFFFFF]/70 transition"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="px-3 py-1 space-y-0.5 shrink-0">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                title={collapsed ? item.label : undefined}
                className={`relative w-full flex items-center gap-3 px-3 py-2 rounded-xl text-[13.5px] font-medium transition-all duration-150 ${
                  collapsed ? "justify-center px-0" : ""
                } ${
                  item.active
                    ? "bg-[#E9E2FF] text-[#3F2A87]"
                    : "text-[#65627A] hover:text-[#27243A] hover:bg-[#FFFFFF]/70"
                }`}
              >
                {item.active && (
                  <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#A78BFA]" />
                )}
                <Icon className={`w-4 h-4 shrink-0 ${item.active ? "text-[#6D28D9]" : ""}`} />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <div className="mx-4 my-3 h-px bg-[#E9E6F2] shrink-0" />

        {/* Conversations List */}
        {!collapsed ? (
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="px-3 pb-2.5 shrink-0">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#858198] absolute left-3 top-2.5" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Search conversations..."
                  aria-label="Search conversations"
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-[#E9E6F2] bg-[#FFFFFF] text-xs text-[#27243A] placeholder:text-[#858198] focus:outline-none focus:border-[#A78BFA] transition"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-4">
              {grouped.length === 0 ? (
                <p className="text-[11px] text-[#858198] text-center py-6">
                  {searchQuery ? "No matching threads" : "No conversations yet"}
                </p>
              ) : (
                grouped.map((g) => (
                  <div key={g.label}>
                    <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#858198]">
                      {g.label}
                    </div>
                    <div className="space-y-0.5 mt-0.5">
                      {g.items.map((c) => {
                        const selected = activeSection === "chat" && activeConvId === c.id;
                        return (
                          <div
                            key={c.id}
                            onClick={() => {
                              onSelectConversation(c.id);
                              onCloseMobile();
                              setMenuId(null);
                            }}
                            className={`relative group flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-[12.5px] cursor-pointer transition ${
                              selected
                                ? "bg-[#FFFFFF] text-[#27243A] font-medium shadow-xs"
                                : "text-[#65627A] hover:text-[#27243A] hover:bg-[#FFFFFF]/65"
                            }`}
                          >
                            {renamingId === c.id ? (
                              <div
                                className="flex items-center gap-1 flex-1"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <input
                                  type="text"
                                  autoFocus
                                  value={renameText}
                                  onChange={(e) => setRenameText(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") handleRenameSubmit(c.id);
                                    if (e.key === "Escape") setRenamingId(null);
                                  }}
                                  className="flex-1 px-2 py-0.5 rounded-lg border border-[#A78BFA] bg-[#FFFFFF] text-xs text-[#27243A] focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleRenameSubmit(c.id)}
                                  className="text-[#269B76] p-0.5"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <>
                                <span className="truncate flex-1">{c.title}</span>
                                <div
                                  className="relative shrink-0"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <button
                                    type="button"
                                    onClick={() => setMenuId(menuId === c.id ? null : c.id)}
                                    className="opacity-0 group-hover:opacity-100 p-1 rounded-md hover:bg-[#F0EEFA] text-[#65627A] transition"
                                    title="Thread options"
                                  >
                                    <MoreHorizontal className="w-3.5 h-3.5" />
                                  </button>

                                  {menuId === c.id && (
                                    <div className="absolute right-0 mt-1 w-32 rounded-xl border border-[#E9E6F2] bg-[#FFFFFF] shadow-lg py-1 z-50">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setMenuId(null);
                                          setRenamingId(c.id);
                                          setRenameText(c.title);
                                        }}
                                        className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-[#27243A] hover:bg-[#F0EEFA]"
                                      >
                                        <Edit2 className="w-3 h-3" /> Rename
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setMenuId(null);
                                          onDeleteConversation(c.id);
                                        }}
                                        className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-[#D85F72] hover:bg-[#F0EEFA]"
                                      >
                                        <Trash2 className="w-3 h-3" /> Delete
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          <div className="flex-1" />
        )}

        {/* Bottom Usage + Profile */}
        <div className="p-3 space-y-2.5 shrink-0">
          {!collapsed && typeof totalTokensUsed === "number" && (
            <div className="px-3 py-2 rounded-xl bg-[#FFFFFF] border border-[#E9E6F2] flex items-center justify-between text-[11px]">
              <span className="text-[#65627A]">Tokens Used</span>
              <span className="font-mono text-[#4C3599] font-medium">
                {totalTokensUsed.toLocaleString()}
              </span>
            </div>
          )}

          {!collapsed ? (
            <div className="p-2 rounded-xl bg-[#FFFFFF] border border-[#E9E6F2] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-8 w-8 rounded-full aether-pastel-gradient text-[#27243A] flex items-center justify-center text-xs font-semibold shrink-0">
                  {(user?.full_name || "U").charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#27243A] truncate">
                    {user?.full_name}
                  </div>
                  <div className="text-[10.5px] text-[#858198] truncate">
                    {user?.email}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="p-1.5 rounded-lg text-[#65627A] hover:text-[#27243A] hover:bg-[#F0EEFA] transition"
                  title="Settings"
                >
                  <Settings className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  className="p-1.5 rounded-lg text-[#65627A] hover:text-[#D85F72] hover:bg-[#F5F3FC] transition"
                  title="Sign out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1.5">
              <button
                type="button"
                onClick={onOpenSettings}
                className="p-2 rounded-xl text-[#65627A] hover:text-[#27243A] hover:bg-[#FFFFFF]"
                title="Settings"
              >
                <Settings className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="p-2 rounded-xl text-[#65627A] hover:text-[#D85F72]"
                title="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
