import React, { useState } from "react";
import { Send, Bot, User, BookOpen, X, FileText, Loader2 } from "lucide-react";
import type { ChatMessage, QueryResponse, SourceCitation } from "./types";

const API_BASE_URL = "http://localhost:8000";

export default function App() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputQuery, setInputQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [selectedSources, setSelectedSources] = useState<
    SourceCitation[] | null
  >(null);

  const handleSend = async (e: React.SubmitEvent) => {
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
    <div className="flex h-screen bg-slate-900 text-slate-100 font-sans">
      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col h-full relative overflow-hidden">
        {/* Top Header */}
        <header className="px-6 py-4 border-b border-slate-800 bg-slate-950 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-600/20 text-indigo-400 rounded-lg">
              <Bot className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-semibold text-base text-slate-100">
                RAG Knowledge Engine
              </h1>
              <p className="text-xs text-slate-400">
                Local Vector Search + Ollama
              </p>
            </div>
          </div>
        </header>

        {/* Message Feed */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-500 gap-2">
              <BookOpen className="w-12 h-12 text-slate-700" />
              <p className="text-sm">
                Ask anything about your indexed documents...
              </p>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-4 max-w-3xl ${
                  msg.sender === "user" ? "ml-auto flex-row-reverse" : ""
                }`}
              >
                {/* Avatar */}
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                    msg.sender === "user"
                      ? "bg-indigo-600"
                      : "bg-slate-800 border border-slate-700"
                  }`}
                >
                  {msg.sender === "user" ? (
                    <User className="w-4 h-4" />
                  ) : (
                    <Bot className="w-4 h-4 text-indigo-400" />
                  )}
                </div>

                {/* Bubble */}
                <div
                  className={`flex flex-col gap-2 rounded-xl p-4 text-sm leading-relaxed ${
                    msg.sender === "user"
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-800/80 border border-slate-700 text-slate-200"
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.text}</p>

                  {/* Source Drawer Button */}
                  {msg.sources && msg.sources.length > 0 && (
                    <div className="pt-2 border-t border-slate-700/60 mt-1 flex items-center justify-between">
                      <button
                        onClick={() => setSelectedSources(msg.sources!)}
                        className="flex items-center gap-1.5 text-xs font-medium text-indigo-400 hover:text-indigo-300 transition-colors"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        Inspect {msg.sources.length} Context Chunk(s)
                      </button>
                      <span className="text-[10px] text-slate-400">
                        {msg.timestamp}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}

          {isLoading && (
            <div className="flex gap-4 max-w-3xl">
              <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center">
                <Bot className="w-4 h-4 text-indigo-400" />
              </div>
              <div className="bg-slate-800/80 border border-slate-700 rounded-xl p-4 flex items-center gap-3 text-sm text-slate-400">
                <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
                Searching vectors & generating response...
              </div>
            </div>
          )}
        </div>

        {/* Input Bar */}
        <form
          onSubmit={handleSend}
          className="p-4 border-t border-slate-800 bg-slate-950"
        >
          <div className="max-w-4xl mx-auto flex gap-2">
            <input
              type="text"
              value={inputQuery}
              onChange={(e) => setInputQuery(e.target.value)}
              placeholder="Ask a question about your indexed files..."
              className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-indigo-500 transition-colors text-slate-100 placeholder-slate-500"
            />
            <button
              type="submit"
              disabled={isLoading || !inputQuery.trim()}
              className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl px-5 py-3 font-medium transition-colors flex items-center justify-center shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>

      {/* Slide-over Source Drawer */}
      {selectedSources && (
        <div className="w-96 border-l border-slate-800 bg-slate-950 p-6 overflow-y-auto flex flex-col gap-4">
          <div className="flex items-center justify-between pb-4 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-indigo-400" />
              <h2 className="font-semibold text-slate-100">
                Retrieved Context
              </h2>
            </div>
            <button
              onClick={() => setSelectedSources(null)}
              className="p-1 hover:bg-slate-800 rounded-md text-slate-400 hover:text-slate-200"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="space-y-4">
            {selectedSources.map((source, index) => (
              <div
                key={index}
                className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between text-xs text-indigo-400 font-mono">
                  <span>Chunk #{index + 1}</span>
                  <span className="truncate max-w-[180px] text-slate-400">
                    {source.source.split(/[/\\]/).pop()}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed font-mono bg-slate-950 p-2.5 rounded-lg border border-slate-800/80 whitespace-pre-wrap">
                  {source.page_content}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
