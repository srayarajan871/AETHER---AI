import type {
  AgentTool,
  AnalyticsSummary,
  Conversation,
  ConversationDetail,
  DocumentItem,
  LanguageCode,
  MemoryItem,
  User,
  VoiceHistoryItem,
} from "../types";

const API_BASE = import.meta.env.VITE_API_URL || "";

function getToken(): string | null {
  return localStorage.getItem("aether_token");
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers || {});
  if (!headers.has("Content-Type") && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      detail = data.detail || detail;
    } catch {
      // ignore non-json error
    }
    throw new Error(detail);
  }
  return res.json();
}

export interface StreamCallbacks {
  onStatus?: (msg: string) => void;
  onMemories?: (memories: unknown[]) => void;
  onCitations?: (citations: unknown[]) => void;
  onToolStart?: (tool: unknown) => void;
  onToolResult?: (tool: unknown) => void;
  onToolError?: (tool: unknown) => void;
  onConfirmationRequired?: (payload: unknown) => void;
  onToken?: (text: string) => void;
  onDone?: (meta: Record<string, unknown>) => void;
  onError?: (err: string) => void;
}

async function consumeSSE(res: Response, callbacks: StreamCallbacks) {
  if (!res.ok || !res.body) {
    let msg = `Stream failed (${res.status})`;
    try {
      const data = await res.json();
      msg = data.detail || msg;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const blocks = buffer.split("\n\n");
    buffer = blocks.pop() || "";

    for (const block of blocks) {
      if (!block.trim()) continue;
      let eventName = "message";
      let dataStr = "";
      for (const line of block.split("\n")) {
        if (line.startsWith("event: ")) {
          eventName = line.slice(7).trim();
        } else if (line.startsWith("data: ")) {
          dataStr += line.slice(6);
        }
      }
      if (!dataStr) continue;
      try {
        const parsed = JSON.parse(dataStr);
        switch (eventName) {
          case "status":
            callbacks.onStatus?.(parsed.message);
            break;
          case "memories":
            callbacks.onMemories?.(parsed);
            break;
          case "citations":
            callbacks.onCitations?.(parsed);
            break;
          case "tool_start":
            callbacks.onToolStart?.(parsed);
            break;
          case "tool_result":
            callbacks.onToolResult?.(parsed);
            break;
          case "tool_error":
            callbacks.onToolError?.(parsed);
            break;
          case "confirmation_required":
            callbacks.onConfirmationRequired?.(parsed);
            break;
          case "token":
            callbacks.onToken?.(parsed.text || "");
            break;
          case "done":
            callbacks.onDone?.(parsed);
            break;
          case "error":
            callbacks.onError?.(parsed.message || "Unknown stream error");
            break;
        }
      } catch {
        // ignore malformed frame
      }
    }
  }
}

export const api = {
  health: () =>
    request<{ status: string; openai_configured: boolean; chat_model: string; database_backend: string }>(
      "/api/health"
    ),

  // Auth
  register: (email: string, full_name: string, password: string) =>
    request<{ access_token: string; user: User }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, full_name, password }),
    }),
  login: (email: string, password: string) =>
    request<{ access_token: string; user: User }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  me: () => request<User>("/api/auth/me"),
  updateMe: (data: Partial<User>) =>
    request<User>("/api/auth/me", { method: "PATCH", body: JSON.stringify(data) }),

  // Conversations
  listConversations: (q?: string) =>
    request<Conversation[]>(`/api/conversations${q ? `?q=${encodeURIComponent(q)}` : ""}`),
  createConversation: (title = "New Conversation", language: LanguageCode = "auto") =>
    request<Conversation>("/api/conversations", {
      method: "POST",
      body: JSON.stringify({ title, language }),
    }),
  getConversation: (id: string) => request<ConversationDetail>(`/api/conversations/${id}`),
  updateConversation: (id: string, data: { title?: string; language?: LanguageCode }) =>
    request<Conversation>(`/api/conversations/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  deleteConversation: (id: string) =>
    request<{ message: string }>(`/api/conversations/${id}`, { method: "DELETE" }),

  streamMessage: async (
    conversationId: string,
    payload: {
      message: string;
      document_ids: string[];
      language: LanguageCode;
      use_agent: boolean;
      edit_message_id?: string;
      confirm_action?: boolean;
    },
    callbacks: StreamCallbacks
  ) => {
    const token = getToken();
    const res = await fetch(`${API_BASE}/api/conversations/${conversationId}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
    });
    await consumeSSE(res, callbacks);
  },

  regenerateMessage: async (
    conversationId: string,
    documentIds: string[],
    callbacks: StreamCallbacks
  ) => {
    const token = getToken();
    const res = await fetch(`${API_BASE}/api/conversations/${conversationId}/regenerate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(documentIds),
    });
    await consumeSSE(res, callbacks);
  },

  translateText: (text: string, target_language: string) =>
    request<{ translated_text: string; target_language: string }>("/api/translate", {
      method: "POST",
      body: JSON.stringify({ text, target_language }),
    }),

  // Documents
  listDocuments: () => request<DocumentItem[]>("/api/documents"),
  uploadDocument: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<DocumentItem>("/api/documents/upload", { method: "POST", body: form });
  },
  searchDocuments: (query: string, document_ids: string[] = [], top_k = 6) =>
    request<
      {
        document_id: string;
        document_name: string;
        page_number: number;
        chunk_index: number;
        excerpt: string;
        score: number;
      }[]
    >("/api/documents/search", {
      method: "POST",
      body: JSON.stringify({ query, document_ids, top_k }),
    }),
  deleteDocument: (id: string) =>
    request<{ message: string }>(`/api/documents/${id}`, { method: "DELETE" }),

  // Memories
  listMemories: () => request<MemoryItem[]>("/api/memories"),
  createMemory: (data: { content: string; category: string; importance?: number }) =>
    request<MemoryItem>("/api/memories", { method: "POST", body: JSON.stringify(data) }),
  updateMemory: (id: string, data: Partial<MemoryItem>) =>
    request<MemoryItem>(`/api/memories/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  deleteMemory: (id: string) =>
    request<{ message: string }>(`/api/memories/${id}`, { method: "DELETE" }),

  // Agents
  listTools: () => request<{ tools: AgentTool[] }>("/api/agents/tools"),
  executeTool: (tool_name: string, argumentsObj: Record<string, unknown>, confirm_action = false) =>
    request<{ status: string; tool: string; result: Record<string, unknown> }>("/api/agents/execute", {
      method: "POST",
      body: JSON.stringify({ tool_name, arguments: argumentsObj, confirm_action }),
    }),

  // Voice
  listVoiceHistory: () => request<VoiceHistoryItem[]>("/api/voice/history"),
  recordVoiceHistory: (data: {
    transcript: string;
    response_text: string;
    language: string;
    mode: string;
    duration_ms?: number;
  }) => request("/api/voice/history", { method: "POST", body: JSON.stringify(data) }),

  // Feedback & Analytics
  submitFeedback: (message_id: string, rating: 1 | -1, comment?: string) =>
    request("/api/feedback", { method: "POST", body: JSON.stringify({ message_id, rating, comment }) }),
  getAnalyticsSummary: () => request<AnalyticsSummary>("/api/analytics/summary"),
};
