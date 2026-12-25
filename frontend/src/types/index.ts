export type ThemeMode = "dark" | "light";
export type LanguageCode = "auto" | "en" | "ta" | "hi" | "es" | "fr";

export interface User {
  id: string;
  email: string;
  full_name: string;
  theme: ThemeMode;
  preferred_language: LanguageCode;
  memory_enabled: boolean;
  created_at: string;
}

export interface Citation {
  document_id: string;
  document_name: string;
  page_number: number;
  chunk_index: number;
  excerpt: string;
  score: number;
}

export interface ToolCallRecord {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
  status: string;
  result?: Record<string, unknown>;
  error?: string;
}

export interface MemoryRef {
  id: string;
  content: string;
  category: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  role: "user" | "assistant" | "system";
  content: string;
  citations: Citation[];
  tool_calls: ToolCallRecord[];
  memories_used: MemoryRef[];
  follow_ups: string[];
  model_used: string;
  tokens_prompt: number;
  tokens_completion: number;
  latency_ms: number;
  detected_language: string;
  feedback_rating?: number | null;
  created_at: string;
}

export interface Conversation {
  id: string;
  title: string;
  language: LanguageCode;
  created_at: string;
  updated_at: string;
  message_count: number;
}

export interface ConversationDetail extends Conversation {
  messages: Message[];
}

export interface DocumentItem {
  id: string;
  original_filename: string;
  file_type: string;
  file_size_bytes: number;
  page_count: number;
  chunk_count: number;
  status: string;
  error_message?: string | null;
  created_at: string;
}

export interface MemoryItem {
  id: string;
  content: string;
  category: "preference" | "fact" | "project" | "goal" | "general";
  importance: number;
  source_conversation_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface AgentTool {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface VoiceHistoryItem {
  id: string;
  transcript: string;
  response_text: string;
  language: string;
  mode: string;
  duration_ms: number;
  created_at: string;
}

export interface AnalyticsSummary {
  total_conversations: number;
  total_messages: number;
  total_documents: number;
  total_memories: number;
  avg_response_time_ms: number;
  total_tokens_prompt: number;
  total_tokens_completion: number;
  total_tokens: number;
  estimated_cost_usd: number;
  thumbs_up_count: number;
  thumbs_down_count: number;
  api_errors_count: number;
  daily_usage: { date: string; messages: number; tokens: number; cost_usd: number }[];
  feature_usage: { feature: string; count: number }[];
  language_breakdown: Record<string, number>;
}
