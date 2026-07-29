import React, { useState, useRef, useEffect } from "react";
import {
  Send,
  Bot,
  User,
  BookOpen,
  X,
  FileText,
  Loader2,
  Upload,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import type { ChatMessage, QueryResponse, SourceCitation } from "./types";

const API_BASE_URL = "http://localhost:8000";

export default function App() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputQuery, setInputQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [selectedSources, setSelectedSources] = useState<
    SourceCitation[] | null
  >(null);

  // Upload Modal States
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadStatus, setUploadStatus] = useState<
    "idle" | "uploading" | "success" | "error"
  >("idle");
  const [statusMessage, setStatusMessage] = useState("");

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  // Handle Drag Events
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  // Handle Drop Event
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setUploadFile(e.dataTransfer.files[0]);
    }
  };

  // Handle File Ingestion Request
  const handleIngestFile = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!uploadFile) return;

    setUploadStatus("uploading");
    const formData = new FormData();
    formData.append("file", uploadFile);

    try {
      const response = await fetch(`${API_BASE_URL}/ingest-file`, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) throw new Error("Upload failed");

      const data = await response.json();
      setUploadStatus("success");
      setStatusMessage(data.message || "File uploaded successfully!");
      setUploadFile(null);
    } catch (err) {
      setUploadStatus("error");
      setStatusMessage("Failed to upload file to backend server.");
    }
  };

  const handleSend = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!inputQuery.trim() || isLoading) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      sender: "user",
      text: inputQuery,
      timestamp: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    setMessages((prev) => [...prev, userMsg]);
    const currentQuery = inputQuery;
    setInputQuery("");
    setIsLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/query`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: currentQuery, top_k: 4 }),
      });

      if (!response.ok) throw new Error("API request failed");

      const data: QueryResponse = await response.json();

      const botMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        sender: "assistant",
        text: data.answer,
        sources: data.sources,
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };

      setMessages((prev) => [...prev, botMsg]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          sender: "assistant",
          text: "Error connecting to RAG backend. Make sure FastAPI server is running.",
          timestamp: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex h-full w-full overflow-hidden bg-slate-900 text-slate-100 font-sans">
      {/* Main Container */}
      <div className="flex-1 flex flex-col h-full min-w-0 bg-slate-900">
        {/* Header */}
        <header className="h-16 px-6 border-b border-slate-800 bg-slate-950/80 backdrop-blur flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-600/20 text-indigo-400 rounded-lg">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-semibold text-sm text-slate-100 leading-none">
                RAG Knowledge Engine
              </h1>
              <p className="text-xs text-slate-400 mt-1">
                Local Vector Search + Ollama
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              setIsUploadOpen(true);
              setUploadStatus("idle");
              setStatusMessage("");
            }}
            className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs px-3 py-2 rounded-lg transition-colors font-medium shrink-0"
          >
            <Upload className="w-4 h-4 text-indigo-400" />
            <span>Upload Document</span>
          </button>
        </header>

        {/* Chat Feed */}
        <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6">
          <div className="max-w-3xl mx-auto space-y-6">
            {messages.length === 0 ? (
              <div className="h-[60vh] flex flex-col items-center justify-center text-slate-500 gap-3 text-center">
                <div className="p-4 bg-slate-800/50 rounded-2xl border border-slate-800">
                  <BookOpen className="w-8 h-8 text-indigo-400" />
                </div>
                <div>
                  <h3 className="text-slate-200 font-medium mb-1">
                    Knowledge Engine Ready
                  </h3>
                  <p className="text-xs text-slate-400 max-w-sm">
                    Ask questions about your indexed files or upload a new
                    document to expand the database.
                  </p>
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex gap-3 max-w-2xl ${
                    msg.sender === "user"
                      ? "ml-auto flex-row-reverse"
                      : "mr-auto"
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-xs ${
                      msg.sender === "user"
                        ? "bg-indigo-600 text-white"
                        : "bg-slate-800 border border-slate-700 text-indigo-400"
                    }`}
                  >
                    {msg.sender === "user" ? (
                      <User className="w-4 h-4" />
                    ) : (
                      <Bot className="w-4 h-4" />
                    )}
                  </div>

                  <div
                    className={`flex flex-col gap-2 rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      msg.sender === "user"
                        ? "bg-indigo-600 text-white rounded-tr-none"
                        : "bg-slate-800/90 border border-slate-700/80 text-slate-200 rounded-tl-none shadow-sm"
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.text}</p>

                    {msg.sources && msg.sources.length > 0 && (
                      <div className="pt-2.5 border-t border-slate-700/60 mt-1 flex items-center justify-between gap-4">
                        <button
                          onClick={() => setSelectedSources(msg.sources!)}
                          className="flex items-center gap-1.5 text-xs font-medium text-indigo-300 hover:text-indigo-200 transition-colors"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          Inspect {msg.sources.length} Context Chunk(s)
                        </button>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {msg.timestamp}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}

            {isLoading && (
              <div className="flex gap-3 max-w-2xl mr-auto">
                <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4 text-indigo-400" />
                </div>
                <div className="bg-slate-800/80 border border-slate-700 rounded-2xl rounded-tl-none px-4 py-3 flex items-center gap-3 text-xs text-slate-400">
                  <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
                  Searching local vectors & generating answer...
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Input Bar */}
        <div className="p-4 border-t border-slate-800 bg-slate-950 shrink-0">
          <form onSubmit={handleSend} className="max-w-3xl mx-auto flex gap-2">
            <input
              type="text"
              value={inputQuery}
              onChange={(e) => setInputQuery(e.target.value)}
              placeholder="Ask a question about your indexed files..."
              className="flex-1 bg-slate-900 border border-slate-700/80 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-indigo-500 transition-colors text-slate-100 placeholder-slate-500"
            />
            <button
              type="submit"
              disabled={isLoading || !inputQuery.trim()}
              className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl px-4 py-3 font-medium transition-all flex items-center justify-center shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>

      {/* Slide-Over Context Drawer */}
      {selectedSources && (
        <aside className="w-80 md:w-96 border-l border-slate-800 bg-slate-950 flex flex-col h-full shrink-0">
          <div className="h-16 px-6 border-b border-slate-800 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-indigo-400" />
              <h2 className="font-semibold text-sm text-slate-100">
                Retrieved Context
              </h2>
            </div>
            <button
              onClick={() => setSelectedSources(null)}
              className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-slate-200 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {selectedSources.map((source, index) => (
              <div
                key={index}
                className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between text-xs text-indigo-400 font-mono">
                  <span>Chunk #{index + 1}</span>
                  <span className="truncate max-w-[160px] text-slate-400 text-[11px]">
                    {source.source.split(/[/\\]/).pop()}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed font-mono bg-slate-950/80 p-2.5 rounded-lg border border-slate-800 whitespace-pre-wrap selection:bg-indigo-500/30">
                  {source.page_content}
                </p>
              </div>
            ))}
          </div>
        </aside>
      )}

      {/* Document Upload Modal */}
      {isUploadOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-4 relative">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="font-semibold text-sm text-slate-100 flex items-center gap-2">
                <Upload className="w-4 h-4 text-indigo-400" />
                Upload Document to Ingest
              </h3>
              <button
                onClick={() => setIsUploadOpen(false)}
                className="p-1 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleIngestFile} className="space-y-4">
              {/* Dropzone Area */}
              <div
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors flex flex-col items-center gap-2 ${
                  dragActive
                    ? "border-indigo-500 bg-indigo-600/10"
                    : "border-slate-700 hover:border-slate-600 bg-slate-950/50"
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.md,.txt"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      setUploadFile(e.target.files[0]);
                    }
                  }}
                />
                <FileText className="w-8 h-8 text-indigo-400" />
                <div>
                  <p className="text-xs font-medium text-slate-200">
                    {uploadFile
                      ? uploadFile.name
                      : "Click to select or drag & drop"}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    PDF, MD, or TXT files supported
                  </p>
                </div>
              </div>

              {/* Status Banner */}
              {uploadStatus === "success" && (
                <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs rounded-xl flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{statusMessage}</span>
                </div>
              )}

              {uploadStatus === "error" && (
                <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs rounded-xl flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{statusMessage}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={!uploadFile || uploadStatus === "uploading"}
                className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-medium py-2.5 rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                {uploadStatus === "uploading" ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Uploading & Ingesting...
                  </>
                ) : (
                  "Submit File"
                )}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
