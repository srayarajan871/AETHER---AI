import React, { useMemo, useState } from "react";
import {
  FileText,
  Trash2,
  Search,
  CheckSquare,
  Square,
  Eye,
  X,
} from "lucide-react";
import { api } from "../services/api";
import { useToast } from "../context/ToastContext";
import type { DocumentItem } from "../types";

interface KnowledgeBaseViewProps {
  documents: DocumentItem[];
  selectedDocIds: string[];
  onToggleDoc: (id: string) => void;
  onRefresh: () => Promise<void>;
}

export function KnowledgeBaseView({
  documents,
  selectedDocIds,
  onToggleDoc,
  onRefresh,
}: KnowledgeBaseViewProps) {
  const { showToast } = useToast();

  const [docSearch, setDocSearch] = useState("");
  const [confirmDeleteDoc, setConfirmDeleteDoc] = useState<DocumentItem | null>(null);
  const [previewDoc, setPreviewDoc] = useState<DocumentItem | null>(null);
  const [previewChunks, setPreviewChunks] = useState<
    { page_number: number; excerpt: string }[]
  >([]);

  const filteredDocs = useMemo(() => {
    if (!docSearch.trim()) return documents;
    const q = docSearch.toLowerCase();
    return documents.filter((d) => d.original_filename.toLowerCase().includes(q));
  }, [documents, docSearch]);

  const handlePreview = async (doc: DocumentItem) => {
    setPreviewDoc(doc);
    setPreviewChunks([]);
    try {
      const matches = await api.searchDocuments(doc.original_filename, [doc.id], 4);
      setPreviewChunks(matches.map((m) => ({ page_number: m.page_number, excerpt: m.excerpt })));
    } catch {
      setPreviewChunks([]);
    }
  };

  const handleDelete = async (doc: DocumentItem) => {
    try {
      await api.deleteDocument(doc.id);
      await onRefresh();
      setConfirmDeleteDoc(null);
      showToast(`Deleted "${doc.original_filename}"`, "info");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Delete failed", "error");
    }
  };

  return (
    <div className="flex-1 h-full overflow-y-auto bg-[#F8F7FF] p-6 sm:p-8">
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="pl-10 lg:pl-0">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#27243A]">
            Knowledge Base
          </h1>
          <p className="text-xs sm:text-sm text-[#65627A] mt-1">
            Manage documents you&apos;ve uploaded from Home or Chat, preview excerpts, or attach them to conversations.
          </p>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#858198] absolute left-3 top-3" />
          <input
            type="text"
            value={docSearch}
            onChange={(e) => setDocSearch(e.target.value)}
            placeholder="Search uploaded documents..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E9E6F2] bg-[#FFFFFF] text-xs text-[#27243A] placeholder:text-[#858198] focus:outline-none focus:border-[#A78BFA]"
          />
        </div>

        {filteredDocs.length === 0 ? (
          <div className="rounded-2xl border border-[#E9E6F2] bg-[#FFFFFF] p-10 text-center">
            <FileText className="w-8 h-8 text-[#858198] mx-auto mb-2.5" />
            <p className="text-sm font-medium text-[#27243A]">
              {documents.length === 0 ? "No documents uploaded yet" : "No matching documents"}
            </p>
            <p className="text-xs text-[#65627A] mt-1">
              Upload a document above to enable semantic search and cited answers in Chat.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredDocs.map((doc) => {
              const active = selectedDocIds.includes(doc.id);
              return (
                <div
                  key={doc.id}
                  className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border transition ${
                    active
                      ? "border-[#C7C9FF] bg-[#E9E2FF]/45"
                      : "border-[#E9E6F2] bg-[#FFFFFF]"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => onToggleDoc(doc.id)}
                      className="text-[#5B44B8] shrink-0"
                      title="Include in Chat"
                    >
                      {active ? (
                        <CheckSquare className="w-4 h-4" />
                      ) : (
                        <Square className="w-4 h-4 text-[#858198]" />
                      )}
                    </button>
                    <FileText className="w-4 h-4 text-[#65627A] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#27243A] truncate">
                        {doc.original_filename}
                      </div>
                      <div className="text-[11px] text-[#858198]">
                        {doc.file_type.toUpperCase()} · {doc.page_count}p · {doc.chunk_count} chunks ·{" "}
                        {(doc.file_size_bytes / 1024).toFixed(1)} KB ·{" "}
                        {new Date(doc.created_at).toLocaleDateString()}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                        doc.status === "ready"
                          ? "bg-[#269B76]/12 text-[#269B76]"
                          : "bg-[#D85F72]/12 text-[#D85F72]"
                      }`}
                    >
                      {doc.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => handlePreview(doc)}
                      className="p-1.5 rounded-lg text-[#65627A] hover:text-[#27243A] hover:bg-[#F0EEFA]"
                      title="Preview excerpts"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteDoc(doc)}
                      className="p-1.5 rounded-lg text-[#65627A] hover:text-[#D85F72] hover:bg-[#F5F3FC]"
                      title="Delete document"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {previewDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#27243A]/25 backdrop-blur-sm p-4"
          onClick={() => setPreviewDoc(null)}
        >
          <div
            className="w-full max-w-xl rounded-2xl border border-[#E9E6F2] bg-[#FFFFFF] p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#27243A] truncate">
                Preview: {previewDoc.original_filename}
              </h3>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="p-1 rounded-lg text-[#65627A] hover:bg-[#F0EEFA]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 max-h-80 overflow-y-auto">
              {previewChunks.length === 0 ? (
                <p className="text-xs text-[#65627A]">No indexed excerpts found.</p>
              ) : (
                previewChunks.map((c, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-[#E9E6F2] bg-[#F5F3FC] p-3 text-xs"
                  >
                    <span className="text-[10px] font-mono text-[#4C3599]">Page {c.page_number}</span>
                    <p className="text-[#27243A] mt-1 leading-relaxed">{c.excerpt}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {confirmDeleteDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#27243A]/25 backdrop-blur-sm p-4"
          onClick={() => setConfirmDeleteDoc(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-[#E9E6F2] bg-[#FFFFFF] p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-semibold text-[#27243A]">Delete Document?</h3>
            <p className="text-xs text-[#65627A]">
              This will permanently remove <strong className="text-[#27243A]">{confirmDeleteDoc.original_filename}</strong> and its vector embeddings.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteDoc(null)}
                className="px-3.5 py-1.5 rounded-xl border border-[#E9E6F2] text-xs text-[#65627A] hover:text-[#27243A]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDelete(confirmDeleteDoc)}
                className="px-3.5 py-1.5 rounded-xl bg-[#D85F72] text-white font-semibold text-xs"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
