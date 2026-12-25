import { useCallback, useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ToastProvider, useToast } from "./context/ToastContext";
import { AuthPage } from "./pages/AuthPage";
import { Sidebar, type NavSection } from "./components/Sidebar";
import { HomeView } from "./components/HomeView";
import { ChatView } from "./components/ChatView";
import { RightPanel, type InspectorTab } from "./components/RightPanel";
import { KnowledgeBaseView } from "./components/KnowledgeBaseView";
import { AnalyticsView } from "./components/AnalyticsView";
import { SettingsModal } from "./components/SettingsModal";
import { api } from "./services/api";
import type {
  Citation,
  Conversation,
  ConversationDetail,
  DocumentItem,
  LanguageCode,
  MemoryRef,
  ToolCallRecord,
} from "./types";

function Workspace() {
  const { user, logout } = useAuth();
  const { showToast } = useToast();

  const [activeSection, setActiveSection] = useState<NavSection>("home");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeConv, setActiveConv] = useState<ConversationDetail | null>(null);
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);

  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [selectedModel, setSelectedModel] = useState("gemini-3.5-flash-lite");
  const [language, setLanguage] = useState<LanguageCode>("auto");
  const [totalTokensUsed, setTotalTokensUsed] = useState<number | undefined>(undefined);

  const [showRightPanel, setShowRightPanel] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("sources");
  const [inspectorData, setInspectorData] = useState<{
    citations: Citation[];
    toolCalls: ToolCallRecord[];
    memories: MemoryRef[];
  }>({ citations: [], toolCalls: [], memories: [] });

  const loadConversations = useCallback(async (q?: string) => {
    const list = await api.listConversations(q);
    setConversations(list);
  }, []);

  const loadDocuments = useCallback(async () => {
    const docs = await api.listDocuments();
    setDocuments(docs);
  }, []);

  const loadUsageSummary = useCallback(async () => {
    try {
      const summary = await api.getAnalyticsSummary();
      setTotalTokensUsed(summary.total_tokens);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadConversations().catch(() => {});
    loadDocuments().catch(() => {});
    loadUsageSummary().catch(() => {});
  }, [loadConversations, loadDocuments, loadUsageSummary]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadConversations(searchQuery).catch(() => {});
    }, 200);
    return () => clearTimeout(timer);
  }, [searchQuery, loadConversations]);

  const selectConversation = async (id: string) => {
    const detail = await api.getConversation(id);
    setActiveConv(detail);
    setActiveSection("chat");
    const lastAssistant = [...detail.messages].reverse().find((m) => m.role === "assistant");
    if (lastAssistant) {
      setInspectorData({
        citations: lastAssistant.citations,
        toolCalls: lastAssistant.tool_calls,
        memories: lastAssistant.memories_used,
      });
    } else {
      setInspectorData({ citations: [], toolCalls: [], memories: [] });
    }
  };

  const handleNewChat = () => {
    setActiveConv(null);
    setActiveSection("chat");
    setInspectorData({ citations: [], toolCalls: [], memories: [] });
  };

  const handleLaunchPrompt = (prompt: string) => {
    setActiveConv(null);
    setPendingPrompt(prompt);
    setActiveSection("chat");
  };

  const handleEnsureConversation = async (): Promise<string> => {
    if (activeConv) return activeConv.id;
    const created = await api.createConversation("New Conversation", language);
    await loadConversations(searchQuery);
    const detail = await api.getConversation(created.id);
    setActiveConv(detail);
    return created.id;
  };

  const handleReloadConversation = async (id: string) => {
    const detail = await api.getConversation(id);
    setActiveConv(detail);
    await loadConversations(searchQuery);
    await loadUsageSummary();
  };

  const handleRenameConversation = async (id: string, title: string) => {
    await api.updateConversation(id, { title });
    await loadConversations(searchQuery);
    if (activeConv?.id === id) {
      setActiveConv((prev) => (prev ? { ...prev, title } : prev));
    }
    showToast("Conversation renamed", "success");
  };

  const handleDeleteConversation = async (id: string) => {
    await api.deleteConversation(id);
    if (activeConv?.id === id) setActiveConv(null);
    await loadConversations(searchQuery);
    showToast("Conversation deleted", "info");
  };

  const toggleDocSelection = (id: string) => {
    setSelectedDocIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleUploadFile = async (file: File) => {
    try {
      const uploaded = await api.uploadDocument(file);
      await loadDocuments();
      if (!selectedDocIds.includes(uploaded.id)) {
        setSelectedDocIds((prev) => [...prev, uploaded.id]);
      }
      showToast(`Indexed "${uploaded.original_filename}"`, "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Upload failed", "error");
    }
  };

  const activeDocuments = documents.filter((d) => selectedDocIds.includes(d.id));

  return (
    <div className="h-screen w-screen flex bg-[#F8F7FF] text-[#27243A] overflow-hidden">
      {/* Mobile Drawer Toggle */}
      <button
        type="button"
        onClick={() => setMobileSidebarOpen((v) => !v)}
        className={`lg:hidden fixed top-3 z-50 p-2 rounded-xl bg-[#FFFFFF] border border-[#E9E6F2] shadow-sm text-[#27243A] transition-all ${
          mobileSidebarOpen ? "left-[212px]" : "left-3"
        }`}
        aria-label="Toggle sidebar"
      >
        {mobileSidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
      </button>

      <Sidebar
        user={user}
        onOpenSettings={() => setSettingsOpen(true)}
        onLogout={logout}
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        onNewChat={handleNewChat}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        conversations={conversations}
        activeConvId={activeConv?.id || null}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSelectConversation={selectConversation}
        onRenameConversation={handleRenameConversation}
        onDeleteConversation={handleDeleteConversation}
        totalTokensUsed={totalTokensUsed}
      />

      <main className="flex-1 flex overflow-hidden">
        {activeSection === "home" && (
          <HomeView
            conversations={conversations}
            documents={documents}
            selectedDocIds={selectedDocIds}
            onToggleDoc={toggleDocSelection}
            onUploadFile={handleUploadFile}
            onLaunchPrompt={handleLaunchPrompt}
            onSelectConversation={selectConversation}
            onNavigate={setActiveSection}
            language={language}
            selectedModel={selectedModel}
            onModelChange={setSelectedModel}
          />
        )}

        {activeSection === "chat" && (
          <>
            <ChatView
              conversation={activeConv}
              documents={documents}
              selectedDocIds={selectedDocIds}
              onToggleDoc={toggleDocSelection}
              onRefreshDocuments={loadDocuments}
              onEnsureConversation={handleEnsureConversation}
              onReloadConversation={handleReloadConversation}
              onInspectContext={(data, tab) => {
                setInspectorData(data);
                if (tab) setInspectorTab(tab);
                setShowRightPanel(true);
              }}
              showRightPanel={showRightPanel}
              onToggleRightPanel={() => setShowRightPanel((v) => !v)}
              selectedModel={selectedModel}
              onModelChange={setSelectedModel}
              language={language}
              onLanguageChange={setLanguage}
              pendingPrompt={pendingPrompt}
              onConsumePendingPrompt={() => setPendingPrompt(null)}
            />
            {showRightPanel && (
              <div className="hidden md:flex">
                <RightPanel
                  citations={inspectorData.citations}
                  toolCalls={inspectorData.toolCalls}
                  memories={inspectorData.memories}
                  activeDocuments={activeDocuments}
                  activeTab={inspectorTab}
                  onTabChange={setInspectorTab}
                  onClose={() => setShowRightPanel(false)}
                  modelLabel={selectedModel}
                  languageLabel={language === "auto" ? "Auto-Detect" : language.toUpperCase()}
                />
              </div>
            )}
          </>
        )}

        {activeSection === "knowledge" && (
          <KnowledgeBaseView
            documents={documents}
            selectedDocIds={selectedDocIds}
            onToggleDoc={toggleDocSelection}
            onRefresh={loadDocuments}
          />
        )}

        {activeSection === "insights" && <AnalyticsView />}
      </main>

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}

function AppShell() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-[#F8F7FF] text-[#65627A] text-sm">
        Initializing AETHER AI...
      </div>
    );
  }
  return user ? <Workspace /> : <AuthPage />;
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <AppShell />
      </ToastProvider>
    </AuthProvider>
  );
}
