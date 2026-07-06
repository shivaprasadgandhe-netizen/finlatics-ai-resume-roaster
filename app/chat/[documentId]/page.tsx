"use client";

import { useSession } from "next-auth/react";
import { useRouter, useParams } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import { Send, ArrowLeft, Copy, Share2, MessageSquare } from "lucide-react";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  sourceCitations?: any[];
  createdAt: string;
}

interface Document {
  id: string;
  originalName: string;
}

export default function ChatPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const params = useParams();
  const documentId = params.documentId as string;

  const [document, setDocument] = useState<Document | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [chatId, setChatId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/auth/signin");
    }
  }, [status, router]);

  useEffect(() => {
    if (status === "authenticated" && documentId) {
      fetchDocument();
    }
  }, [status, documentId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const fetchDocument = async () => {
    try {
      const response = await fetch(`/api/documents/list`);
      if (response.ok) {
        const data = await response.json();
        const doc = data.documents.find((d: Document) => d.id === documentId);
        if (doc) {
          setDocument(doc);
        }
      }
    } catch (error) {
      console.error("Failed to fetch document", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || sending) return;

    const userMessage = input;
    setInput("");
    setSending(true);

    const tempUserMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: userMessage,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, tempUserMessage]);

    try {
      const response = await fetch("/api/documents/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentId,
          query: userMessage,
          chatId: chatId || undefined,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setChatId(data.chatId);

        const assistantMessage: Message = {
          id: data.messageId,
          role: "assistant",
          content: data.answer,
          sourceCitations: data.citations,
          createdAt: new Date().toISOString(),
        };

        setMessages((prev) => [...prev, assistantMessage]);
      } else {
        const error = await response.json();
        alert(error.error || "Failed to process query");
        setMessages((prev) => prev.slice(0, -1));
      }
    } catch (error) {
      console.error("Query failed", error);
      alert("Failed to process query");
      setMessages((prev) => prev.slice(0, -1));
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-brand-dark flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-brand-accent"></div>
          <p className="mt-4 text-gray-400">Loading chat...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-brand-dark flex flex-col">
      {/* Header */}
      <header className="border-b border-gray-800/50 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => router.push("/dashboard")}
              className="btn-secondary p-2 hover:bg-gray-700"
            >
              <ArrowLeft size={20} />
            </button>
            <div>
              <h1 className="heading-md">{document?.originalName}</h1>
              <p className="text-gray-400 text-sm">AI Resume Analysis</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button className="btn-secondary p-2">
              <Copy size={20} />
            </button>
            <button className="btn-secondary p-2">
              <Share2 size={20} />
            </button>
          </div>
        </div>
      </header>

      {/* Chat Messages */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {messages.length === 0 ? (
            <div className="text-center py-12">
              <MessageSquare className="mx-auto text-gray-600 mb-4" size={48} />
              <p className="text-gray-400 mb-2">No messages yet</p>
              <p className="text-gray-500 text-sm">Ask a question about the resume to get started</p>
            </div>
          ) : (
            <div className="space-y-6">
              {messages.map((message) => (
                <div key={message.id} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-2xl ${
                      message.role === "user"
                        ? "bg-brand-accent/20 text-gray-100 border border-brand-accent/30"
                        : "bg-gray-900/50 text-gray-100 border border-gray-800/50"
                    } rounded-lg p-4`}
                  >
                    <p className="whitespace-pre-wrap">{message.content}</p>
                    {message.sourceCitations && message.sourceCitations.length > 0 && (
                      <div className="mt-4 pt-4 border-t border-gray-700/50">
                        <p className="text-xs font-semibold text-gray-400 mb-2">Sources:</p>
                        <div className="space-y-2">
                          {message.sourceCitations.map((citation, idx) => (
                            <div key={idx} className="text-xs text-gray-500 bg-gray-900/50 p-2 rounded">
                              <span className="font-semibold">Page {citation.page || "N/A"}:</span>
                              <p className="mt-1">{citation.content.substring(0, 150)}...</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {sending && (
                <div className="flex justify-start">
                  <div className="bg-gray-900/50 text-gray-100 border border-gray-800/50 rounded-lg p-4">
                    <div className="flex gap-2">
                      <div className="h-2 w-2 bg-brand-accent rounded-full animate-bounce"></div>
                      <div className="h-2 w-2 bg-brand-accent rounded-full animate-bounce" style={{ animationDelay: "0.2s" }}></div>
                      <div className="h-2 w-2 bg-brand-accent rounded-full animate-bounce" style={{ animationDelay: "0.4s" }}></div>
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>
      </div>

      {/* Input Form */}
      <div className="border-t border-gray-800/50 backdrop-blur-md sticky bottom-0">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <form onSubmit={handleSendMessage} className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a question about the resume..."
              className="input-field flex-1"
              disabled={sending}
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="btn-primary p-2"
            >
              <Send size={20} />
            </button>
          </form>
          <p className="text-xs text-gray-500 mt-2">
            Tip: Ask about qualifications, experience, skills, or career progression for detailed analysis.
          </p>
        </div>
      </div>
    </div>
  );
}
