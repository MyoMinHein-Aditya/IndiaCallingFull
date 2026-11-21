'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, X, Send, RotateCw, CheckCircle2, AlertTriangle, ShieldCheck } from 'lucide-react';

interface ChatMessage {
  id: string;
  sender: 'assistant' | 'user';
  text: string;
  timestamp: string;
  requiresApproval?: boolean;
  pendingActionId?: string;
  previewSummary?: string;
  approvalStatus?: 'PENDING' | 'APPROVED' | 'REJECTED';
}

const SUGGESTIONS = [
  { label: 'Create Real Estate Agent', prompt: 'Create a Hindi female real estate outbound calling agent for Project A.' },
  { label: 'Create Outbound Campaign', prompt: 'Create an outbound campaign using an existing agent.' },
  { label: 'Analyze Last Campaign', prompt: 'Analyze my previous campaign.' },
  { label: 'Check Billing Ledger', prompt: 'Show me my current billing and usage summary.' },
];

export function FloatingAIAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: "Namaste! I am your India Calling AI Manager. I can configure Indic voice agents, launch compliance-checked campaigns, analyze call performance, query your knowledge base, and check billing. How can I help today?",
      timestamp: 'Just now',
    },
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [evaluatingActionId, setEvaluatingActionId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen]);

  const handleSend = async (userText?: string) => {
    const textToSend = userText || input;
    if (!textToSend.trim() || isTyping) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: textToSend.trim(),
      timestamp: new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      }).format(new Date()),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!userText) setInput('');
    setIsTyping(true);

    try {
      const res = await fetch('/api/ai-manager/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: textToSend.trim(),
          conversationId,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Error processing AI instruction');

      if (data.conversationId) setConversationId(data.conversationId);

      const aiMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        sender: 'assistant',
        text: data.reply || "Done. I've processed your request.",
        timestamp: new Intl.DateTimeFormat('en-IN', {
          timeZone: 'Asia/Kolkata',
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
        }).format(new Date()),
        requiresApproval: data.requiresApproval,
        pendingActionId: data.pendingActionId,
        previewSummary: data.previewSummary,
        approvalStatus: data.requiresApproval ? 'PENDING' : undefined,
      };

      setMessages((prev) => [...prev, aiMsg]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: 'assistant',
          text: `⚠️ Error: ${err.message || 'Unable to connect to AI Manager service.'}`,
          timestamp: 'Just now',
        },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleApprovalDecision = async (actionId: string, decision: 'APPROVE' | 'REJECT') => {
    try {
      setEvaluatingActionId(actionId);
      const res = await fetch('/api/ai-manager/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actionId,
          decision,
          conversationId,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Error executing action');

      setMessages((prev) =>
        prev.map((m) =>
          m.pendingActionId === actionId
            ? { ...m, approvalStatus: decision === 'APPROVE' ? 'APPROVED' : 'REJECTED' }
            : m
        )
      );

      const followUpMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        sender: 'assistant',
        text: decision === 'APPROVE'
          ? `Action approved and executed successfully: ${data.resultSummary || 'Operation completed.'}`
          : 'Action cancelled per your request.',
        timestamp: new Intl.DateTimeFormat('en-IN', {
          timeZone: 'Asia/Kolkata',
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
        }).format(new Date()),
      };
      setMessages((prev) => [...prev, followUpMsg]);
    } catch (err: any) {
      alert(`Approval Error: ${err.message}`);
    } finally {
      setEvaluatingActionId(null);
    }
  };

  return (
    <>
      {/* Floating Action Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="fixed bottom-6 right-6 z-40 bg-[#121214] hover:bg-neutral-800 text-white p-3.5 rounded-full shadow-2xl flex items-center gap-2 transition-all duration-200 active:scale-95 group"
        aria-label="Toggle AI Assistant"
      >
        <Sparkles className="w-5 h-5 text-[#FF6A00] animate-pulse" />
        <span className="text-xs font-bold tracking-wide pr-1">AI Assistant</span>
      </button>

      {/* Floating Chat Modal Panel */}
      {isOpen && (
        <div className="fixed bottom-20 right-4 sm:right-6 z-[80] w-[95vw] sm:w-[420px] h-[580px] max-h-[85vh] bg-white rounded-3xl shadow-2xl border border-neutral-200 flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200">
          {/* Header */}
          <div className="p-4 bg-[#121214] text-white flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-[#FF6A00]" />
              </div>
              <div>
                <h3 className="text-xs font-bold tracking-tight">India Calling AI Assistant</h3>
                <p className="text-[10px] text-neutral-400">Autonomous Voice Ops Manager</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1.5 rounded-xl hover:bg-white/10 text-neutral-400 hover:text-white transition-colors"
              aria-label="Close Assistant"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-3.5 py-1.5 bg-neutral-100 border-b border-neutral-200 flex items-center gap-2 text-[11px] text-neutral-700">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-[#16A34A]" />
            <span>Connected to Groq Engine. All actions require authorization.</span>
          </div>

          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-white">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    msg.sender === 'user'
                      ? 'bg-[#121214] text-white shadow-xs rounded-br-none'
                      : 'bg-neutral-50 text-neutral-900 border border-neutral-200 rounded-bl-none'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.text}</p>

                  {/* Approval Prompt Box */}
                  {msg.requiresApproval && msg.pendingActionId && (
                    <div className="mt-2.5 p-2.5 bg-white rounded-xl border border-amber-200 shadow-xs space-y-2">
                      <div className="flex items-center gap-1.5 text-amber-800 font-semibold text-[11px]">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                        <span>Approval Required</span>
                      </div>
                      <p className="text-[11px] text-neutral-600">
                        {msg.previewSummary || 'Please approve to execute this sensitive operation.'}
                      </p>

                      {msg.approvalStatus === 'PENDING' ? (
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={evaluatingActionId === msg.pendingActionId}
                            onClick={() => handleApprovalDecision(msg.pendingActionId!, 'APPROVE')}
                            className="flex-1 px-2.5 py-1.5 text-[11px] font-semibold bg-[#121214] hover:bg-black text-white rounded-xl transition-colors flex items-center justify-center gap-1 shadow-xs"
                          >
                            <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                            <span>Approve &amp; Execute</span>
                          </button>
                          <button
                            type="button"
                            disabled={evaluatingActionId === msg.pendingActionId}
                            onClick={() => handleApprovalDecision(msg.pendingActionId!, 'REJECT')}
                            className="px-2.5 py-1.5 text-[11px] font-semibold bg-neutral-100 hover:bg-neutral-200 text-neutral-700 rounded-xl transition-colors"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="text-[10px] font-semibold text-neutral-500 pt-1">
                          Status: {msg.approvalStatus}
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-1.5 mt-1 text-[10px] text-neutral-400 px-1">
                  <span>{msg.timestamp}</span>
                </div>
              </div>
            ))}

            {isTyping && (
              <div className="flex items-center gap-2 text-xs text-neutral-400 p-2">
                <RotateCw className="w-3.5 h-3.5 animate-spin text-[#FF6A00]" />
                <span>AI Manager is processing instruction...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Suggestions Chips */}
          <div className="px-3.5 py-2 border-t border-neutral-100 bg-neutral-50/50 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
            {SUGGESTIONS.map((s, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleSend(s.prompt)}
                className="whitespace-nowrap px-3 py-1 text-[11px] rounded-full bg-white border border-neutral-200 text-neutral-800 hover:border-neutral-900 transition-colors"
              >
                {s.label}
              </button>
            ))}
          </div>

          {/* Chat Input */}
          <div className="p-3 border-t border-neutral-100 bg-white">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                placeholder="Instruct AI Manager..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                className="flex-1 px-3.5 py-2 text-xs rounded-xl bg-neutral-50 border border-neutral-200 text-neutral-900 placeholder-neutral-400 focus:outline-hidden focus:ring-1 focus:ring-neutral-900 transition-colors"
              />
              <button
                type="submit"
                disabled={!input.trim() || isTyping}
                className="p-2.5 rounded-xl bg-[#121214] hover:bg-black disabled:opacity-40 text-white shadow-xs transition-all"
                title="Send Message"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

export default FloatingAIAssistant;
