"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import {
  Sparkles,
  Send,
  X,
  Bot,
  User,
  RefreshCw,
  ShieldCheck,
  Zap,
  Layers,
  CheckCircle2,
} from "lucide-react";

interface Message {
  id: string;
  sender: "user" | "assistant";
  text: string;
  timestamp: Date;
  model?: string;
  isError?: boolean;
  errorCode?: string;
  latencyMs?: number;
}

const QUICK_PROMPTS = [
  {
    title: "High-risk patterns",
    prompt: "Summarize the critical risk student distribution, main contributing risk factors, and which cohorts need urgent mentoring support.",
  },
  {
    title: "Chronic absenteeism",
    prompt: "Break down chronic absenteeism (<75% attendance) across FY, SY, TY, and Final Year engineering cohorts. What patterns are evident?",
  },
  {
    title: "Department comparison",
    prompt: "Compare academic risk, attendance compliance, and course backlog density across all 6 university departments.",
  },
  {
    title: "Support strategies",
    prompt: "Suggest evidence-based, non-punitive academic intervention strategies for students struggling with attendance and midterms.",
  },
  {
    title: "Mentoring workload",
    prompt: "Evaluate the current mentoring intervention workload, active cases vs overdue cases, and recommend priority follow-ups.",
  },
];

function renderInlineMarkdown(line: string): React.ReactNode {
  const parts = line.split(/(\*\*.*?\*\*|`.*?`)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={i} className="font-semibold text-[#16201B] dark:text-[#E9EFEA]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code
          key={i}
          className="font-mono text-[11px] px-1 py-0.5 rounded bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] text-[#255446] dark:text-[#34D399]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

interface AiAcademicAssistantProps {
  isOpen: boolean;
  onClose: () => void;
  defaultPrompt?: string;
}

export function AiAcademicAssistant({
  isOpen,
  onClose,
  defaultPrompt,
}: AiAcademicAssistantProps) {
  const [messages, setMessages] = React.useState<Message[]>([
    {
      id: "initial-welcome",
      sender: "assistant",
      text: "Hello! I am your **Academic AI Advisor** for MIT-ADT University.\n\nI synthesize cohort performance, explain **Rule-v2.0** risk drivers, identify chronic absenteeism trends, and recommend evidence-grounded academic support strategies.",
      timestamp: new Date(),
      model: "Gemini AI Assistant",
    },
  ]);
  const [inputValue, setInputValue] = React.useState(defaultPrompt || "");
  const [isLoading, setIsLoading] = React.useState(false);
  const [activeModel, setActiveModel] = React.useState<string>("Gemini AI Assistant");
  const messagesEndRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  React.useEffect(() => {
    if (isOpen) {
      scrollToBottom();
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [isOpen, messages]);

  React.useEffect(() => {
    if (defaultPrompt) {
      setInputValue(defaultPrompt);
    }
  }, [defaultPrompt]);

  // Close on Escape key
  React.useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const handleSend = async (customPrompt?: string) => {
    const promptToSend = (customPrompt || inputValue).trim();
    if (!promptToSend || isLoading) return;

    const userMessageId = `user-${Date.now()}`;
    const newUserMessage: Message = {
      id: userMessageId,
      sender: "user",
      text: promptToSend,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, newUserMessage]);
    setInputValue("");
    setIsLoading(true);

    try {
      const res = await fetch("/api/ai/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: promptToSend }),
      });

      const data = await res.json();
      if (data.model) {
        setActiveModel(data.model);
      }

      if (res.ok && data.success) {
        const assistantMessage: Message = {
          id: `assistant-${Date.now()}`,
          sender: "assistant",
          text: data.answer,
          timestamp: new Date(),
          model: data.model,
          latencyMs: data.latencyMs,
        };
        setMessages((prev) => [...prev, assistantMessage]);
      } else {
        const errorMessage: Message = {
          id: `assistant-err-${Date.now()}`,
          sender: "assistant",
          text:
            data.code === "MISSING_KEY"
              ? "**Google Gemini API Key Not Configured**\n\nThe server environment does not have `GEMINI_API_KEY` configured. Add your Google Gemini API key to enable live synthesis."
              : data.error || "Failed to generate AI analysis. Please try again.",
          timestamp: new Date(),
          model: data.model || activeModel,
          isError: true,
          errorCode: data.code,
        };
        setMessages((prev) => [...prev, errorMessage]);
      }
    } catch {
      const networkErrorMessage: Message = {
        id: `assistant-err-${Date.now()}`,
        sender: "assistant",
        text: "**Network Error**: Unable to connect to the AI Advisor service. Please verify your connection.",
        timestamp: new Date(),
        isError: true,
      };
      setMessages((prev) => [...prev, networkErrorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (!isOpen || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-end sm:p-4 md:p-5 bg-black/25 dark:bg-black/50 backdrop-blur-[2px] transition-opacity animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex flex-col w-full h-[100dvh] sm:w-[440px] md:w-[450px] sm:h-[80vh] sm:max-h-[82vh] sm:rounded-[22px] overflow-hidden bg-[#FBFCFA] dark:bg-[#172621] text-[#16201B] dark:text-[#E9EFEA] border border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] shadow-[0_26px_60px_-15px_rgba(16,28,22,0.38),0_2px_10px_rgba(16,28,22,0.1)] dark:shadow-[0_26px_65px_-12px_rgba(0,0,0,0.75)] pb-[env(safe-area-inset-bottom,0px)]"
        role="dialog"
        aria-modal="true"
        aria-label="Academic AI Advisor"
      >
        {/* 1. Compact Olvara Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] bg-[#F3F5F1] dark:bg-[#1E312B] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-[12px] bg-[#15241F] dark:bg-[#255446] text-[#EBDFC6] shadow-xs shrink-0">
              <Sparkles className="h-4 w-4 text-[#EBDFC6]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-[13.5px] font-bold tracking-tight text-[#16201B] dark:text-[#E9EFEA] truncate">
                  Academic AI Advisor
                </h2>
                <span className="font-mono text-[9.5px] font-semibold px-2 py-0.5 rounded-[10px] bg-[#15241F] dark:bg-[#121E1A] text-[#EBDFC6] border border-white/[0.08] shrink-0">
                  {activeModel}
                </span>
              </div>
              <p className="text-[11px] text-[#59645E] dark:text-[#95A59C] truncate">
                Evidence-grounded copilot · MIT-ADT University
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[10px] p-1.5 text-[#59645E] dark:text-[#95A59C] hover:bg-[rgba(20,32,27,0.06)] dark:hover:bg-white/[0.08] hover:text-[#16201B] dark:hover:text-[#E9EFEA] transition-colors shrink-0"
            aria-label="Close Academic AI Advisor"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 2. Evidence-Grounded Context Strip */}
        <div className="flex items-center justify-between px-4 py-1.5 border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] bg-[#FBFCFA] dark:bg-[#121E1A] text-[10.5px] text-[#59645E] dark:text-[#95A59C] shrink-0">
          <div className="flex items-center gap-1.5 font-medium truncate">
            <ShieldCheck className="h-3.5 w-3.5 text-[#255446] dark:text-[#34D399] shrink-0" />
            <span className="truncate">Grounded in live cohort metrics · Zero PII transmitted</span>
          </div>
          <span className="font-mono text-[9.5px] text-[#255446] dark:text-[#34D399] font-semibold shrink-0 ml-2">
            rule-v2.0
          </span>
        </div>

        {/* 3. Scrollable Conversation Area */}
        <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3 bg-[#FBFCFA] dark:bg-[#172621]">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-2.5 text-xs leading-relaxed ${
                msg.sender === "user" ? "justify-end" : "justify-start"
              }`}
            >
              {msg.sender === "assistant" && (
                <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-[9px] bg-[#15241F] dark:bg-[#1E312B] text-[#EBDFC6] border border-white/[0.08] mt-0.5">
                  <Bot className="h-3.5 w-3.5" />
                </div>
              )}
              <div
                className={`max-w-[86%] rounded-[16px] px-3.5 py-2.5 ${
                  msg.sender === "user"
                    ? "bg-[#15241F] dark:bg-[#255446] text-[#FBFCFA] rounded-tr-[4px] shadow-xs"
                    : msg.isError
                    ? "bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200 border border-rose-200 dark:border-rose-800/70 rounded-tl-[4px]"
                    : "bg-[#F3F5F1] dark:bg-[#1E312B] text-[#16201B] dark:text-[#E9EFEA] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] rounded-tl-[4px]"
                }`}
              >
                <div className="space-y-1.5 whitespace-pre-wrap text-[12px] leading-[1.5]">
                  {msg.text.split("\n").map((line, idx) => {
                    if (!line.trim()) return <div key={idx} className="h-1" />;
                    if (line.startsWith("### ")) {
                      return (
                        <h4 key={idx} className="font-bold text-[#16201B] dark:text-[#E9EFEA] text-xs mt-1.5 mb-0.5">
                          {line.replace("### ", "")}
                        </h4>
                      );
                    }
                    if (line.startsWith("## ")) {
                      return (
                        <h3 key={idx} className="font-bold text-[#16201B] dark:text-[#E9EFEA] text-[13px] mt-1.5 mb-0.5">
                          {line.replace("## ", "")}
                        </h3>
                      );
                    }
                    if (line.startsWith("- ") || line.startsWith("* ")) {
                      return (
                        <div key={idx} className="flex items-start gap-1.5 pl-0.5">
                          <span className="text-[#255446] dark:text-[#34D399] font-bold">•</span>
                          <span>{renderInlineMarkdown(line.substring(2))}</span>
                        </div>
                      );
                    }
                    return <p key={idx}>{renderInlineMarkdown(line)}</p>;
                  })}
                </div>

                {msg.sender === "assistant" && !msg.isError && (
                  <div className="mt-2 pt-1.5 border-t border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] flex items-center justify-between text-[10px] font-mono text-[#59645E] dark:text-[#95A59C]">
                    <span>{msg.model || activeModel}</span>
                    {msg.latencyMs ? <span>{msg.latencyMs}ms</span> : <span>Verified Context</span>}
                  </div>
                )}
              </div>
              {msg.sender === "user" && (
                <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-[9px] bg-[#255446] text-[#FBFCFA] mt-0.5">
                  <User className="h-3.5 w-3.5" />
                </div>
              )}
            </div>
          ))}

          {/* Compact Initial Snapshot Card (Eliminates empty dead gap when only welcome message is shown) */}
          {messages.length === 1 && !isLoading && (
            <div className="ml-8 p-3 rounded-[16px] bg-[#F3F5F1]/70 dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] space-y-2">
              <div className="flex items-center justify-between text-[10.5px] font-mono uppercase tracking-wider text-[#59645E] dark:text-[#95A59C] font-semibold">
                <span className="flex items-center gap-1.5">
                  <Layers className="w-3 h-3 text-[#255446] dark:text-[#34D399]" />
                  Active Institutional Scope
                </span>
                <span className="text-[#255446] dark:text-[#34D399]">Live Indexed</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2 rounded-[12px] bg-[#FBFCFA] dark:bg-[#172621] border border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
                  <div className="font-mono text-xs font-bold text-[#16201B] dark:text-[#E9EFEA]">987</div>
                  <div className="text-[10px] text-[#59645E] dark:text-[#95A59C]">Students</div>
                </div>
                <div className="p-2 rounded-[12px] bg-[#FBFCFA] dark:bg-[#172621] border border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
                  <div className="font-mono text-xs font-bold text-[#255446] dark:text-[#34D399]">75.0%</div>
                  <div className="text-[10px] text-[#59645E] dark:text-[#95A59C]">Statutory Cut</div>
                </div>
                <div className="p-2 rounded-[12px] bg-[#FBFCFA] dark:bg-[#172621] border border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
                  <div className="font-mono text-xs font-bold text-[#D39447]">10.0</div>
                  <div className="text-[10px] text-[#59645E] dark:text-[#95A59C]">CBCS Scale</div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-[10.5px] text-[#59645E] dark:text-[#95A59C]">
                <CheckCircle2 className="w-3 h-3 text-[#255446] dark:text-[#34D399] shrink-0" />
                <span>Select a prompt chip below or ask any cohort question.</span>
              </div>
            </div>
          )}

          {/* Restrained Loading Indicator */}
          {isLoading && (
            <div className="flex gap-2.5 text-xs leading-relaxed justify-start items-center">
              <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-[9px] bg-[#15241F] dark:bg-[#1E312B] text-[#EBDFC6]">
                <Bot className="h-3.5 w-3.5" />
              </div>
              <div className="bg-[#F3F5F1] dark:bg-[#1E312B] text-[#59645E] dark:text-[#95A59C] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] rounded-[16px] rounded-tl-[4px] px-3.5 py-2 flex items-center gap-2">
                <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#255446] dark:text-[#34D399]" />
                <span className="text-[11px] font-medium text-[#16201B] dark:text-[#E9EFEA]">
                  Synthesizing institutional insights...
                </span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* 4. Compact Suggested Prompt Pill Chips */}
        <div className="border-t border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] bg-[#F3F5F1]/70 dark:bg-[#121E1A] px-3.5 py-2.5 shrink-0">
          <div className="flex items-center gap-1.5 mb-1.5 text-[10.5px] font-semibold text-[#59645E] dark:text-[#95A59C] uppercase tracking-wider font-mono">
            <Zap className="w-3 h-3 text-[#D39447]" />
            <span>Suggested Prompts</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((qp, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleSend(qp.prompt)}
                disabled={isLoading}
                className="text-[11px] font-semibold text-[#16201B] dark:text-[#E9EFEA] bg-[#FBFCFA] dark:bg-[#1E312B] hover:bg-[#EBDFC6] dark:hover:bg-[#255446] hover:text-[#15241F] dark:hover:text-[#FBFCFA] border border-[rgba(20,32,27,0.1)] dark:border-white/[0.1] rounded-full px-2.5 py-1 transition-all text-left disabled:opacity-50"
              >
                {qp.title}
              </button>
            ))}
          </div>
        </div>

        {/* 5. Fixed Bottom Input Area */}
        <div className="border-t border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] bg-[#F3F5F1] dark:bg-[#1E312B] p-3 space-y-1.5 shrink-0">
          <div className="relative flex items-center">
            <textarea
              ref={inputRef}
              rows={2}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about high-risk patterns, attendance, or support strategies..."
              className="w-full resize-none rounded-[14px] border border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] bg-[#FBFCFA] dark:bg-[#121E1A] py-2 pl-3 pr-10 text-xs text-[#16201B] dark:text-[#E9EFEA] placeholder:text-[#59645E]/70 dark:placeholder:text-[#95A59C]/70 focus:border-[#255446] dark:focus:border-[#34D399] focus:outline-none focus:ring-1 focus:ring-[#255446]"
              maxLength={2000}
              disabled={isLoading}
            />
            <button
              type="button"
              onClick={() => handleSend()}
              disabled={isLoading || !inputValue.trim()}
              className="absolute right-2 bottom-2 rounded-[10px] bg-[#15241F] dark:bg-[#255446] p-1.5 text-[#FBFCFA] hover:bg-[#255446] dark:hover:bg-[#2E6857] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              aria-label="Send prompt"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex items-center justify-between text-[10px] text-[#59645E] dark:text-[#95A59C] px-1">
            <span>Enter to send · Shift+Enter for new line</span>
            <span className="font-mono">{inputValue.length}/2000</span>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

