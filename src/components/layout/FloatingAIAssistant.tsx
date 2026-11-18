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
  { label: 'Create Outbound Campaign', prompt: 'Create an outbound campaign using Project A and its existing agent.' },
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
    const textToSend = (userText || input).trim();
    if (!textToSend || isTyping) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    try {
      const res = await fetch('/api/ai-manager/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: textToSend,
          conversationId: conversationId || undefined,
        }),
      });

      const data = await res.json();

      if (data.conversationId) {
        setConversationId(data.conversationId);
      }

      if (!res.ok) {
        throw new Error(data.message || 'AI request failed');
      }

      const botMsg: ChatMessage = {
        id: `bot-${Date.now()}`,
        sender: 'assistant',
        text: data.reply || 'Operation processed.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        requiresApproval: data.requiresApproval,
        pendingActionId: data.pendingActionId,
        previewSummary: data.previewSummary,
        approvalStatus: data.requiresApproval ? 'PENDING' : undefined,
      };

      setMessages((prev) => [...prev, botMsg]);
    } catch (err: any) {
      const errorMsg: ChatMessage = {
        id: `bot-err-${Date.now()}`,
        sender: 'assistant',
        text: `Error: ${err.message || 'Failed to communicate with AI Manager.'}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleApprovalDecision = async (pendingActionId: string, decision: 'APPROVE' | 'REJECT') => {
    setEvaluatingActionId(pendingActionId);
    try {
      const res = await fetch('/api/ai-manager/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pendingActionId, decision }),
      });

      const data = await res.json();

      setMessages((prev) =>
        prev.map((m) =>
          m.pendingActionId === pendingActionId
            ? {
                ...m,
                approvalStatus: decision === 'APPROVE' ? 'APPROVED' : 'REJECTED',
              }
            : m
        )
      );

      const statusMsg: ChatMessage = {
        id: `approval-${Date.now()}`,
        sender: 'assistant',
        text:
          decision === 'APPROVE'
            ? `Action approved and executed successfully.`
            : `Action was cancelled/rejected by user.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, statusMsg]);
    } catch (err: any) {
      alert(`Approval operation failed: ${err.message}`);
    } finally {
      setEvaluatingActionId(null);
    }
  };

  return (
    <>
      {/* Floating Trigger Button */}
      <div className="fixed bottom-6 right-6 z-50">
        {!isOpen && (
          <button
            onClick={() => setIsOpen(true)}
            aria-label="Open India Calling AI Manager"
            className="group relative flex items-center gap-2.5 px-4 py-3 rounded-full bg-[#FF6A00] hover:bg-[#E85D00] text-white shadow-lg shadow-orange-500/25 transition-all duration-200 hover:scale-105 active:scale-95"
          >
            <span className="relative flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-white"></span>
            </span>
            <Sparkles className="w-5 h-5 transition-transform duration-200 group-hover:rotate-12" />
            <span className="text-xs font-semibold tracking-wide">AI Manager</span>
          </button>
        )}
      </div>

      {/* Floating Chat Modal */}
      {isOpen && (
        <div className="fixed bottom-6 right-6 z-50 w-[92vw] sm:w-[420px] h-[580px] max-h-[85vh] bg-white rounded-3xl border border-[#E7E0D5] shadow-2xl flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200">
          {/* Header */}
          <div className="p-4 bg-[#F7F5F0] border-b border-[#E7E0D5] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-[#FF6A00] text-white flex items-center justify-center shadow-sm">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-[#292524] tracking-tight">AI Manager</h3>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    LIVE
                  </span>
                </div>
                <p className="text-[11px] text-[#78716C]">India Calling Autonomous Copilot</p>
              </div>
            </div>

            <button
              onClick={() => setIsOpen(false)}
              className="p-1.5 rounded-xl hover:bg-stone-200 text-stone-500 hover:text-stone-800 transition-colors"
              title="Close Manager"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Active Status Banner */}
          <div className="px-3.5 py-1.5 bg-emerald-50/70 border-b border-emerald-100 flex items-center gap-2 text-[11px] text-emerald-800">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
            <span>Connected to Groq Engine. All actions require authorization.</span>
          </div>

          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-[#FFFFFF]">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    msg.sender === 'user'
                      ? 'bg-[#FF6A00] text-white shadow-sm rounded-br-none'
                      : 'bg-[#F7F5F0] text-[#292524] border border-[#E7E0D5] rounded-bl-none'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.text}</p>

                  {/* Approval Prompt Box */}
                  {msg.requiresApproval && msg.pendingActionId && (
                    <div className="mt-2.5 p-2.5 bg-white rounded-xl border border-amber-200 shadow-sm space-y-2">
                      <div className="flex items-center gap-1.5 text-amber-800 font-semibold text-[11px]">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                        <span>Approval Required</span>
                      </div>
                      <p className="text-[11px] text-stone-600">
                        {msg.previewSummary || 'Please approve to execute this sensitive operation.'}
                      </p>

                      {msg.approvalStatus === 'PENDING' ? (
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={evaluatingActionId === msg.pendingActionId}
                            onClick={() => handleApprovalDecision(msg.pendingActionId!, 'APPROVE')}
                            className="flex-1 px-2.5 py-1.5 text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-colors flex items-center justify-center gap-1 shadow-sm"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Approve &amp; Execute</span>
                          </button>
                          <button
                            type="button"
                            disabled={evaluatingActionId === msg.pendingActionId}
                            onClick={() => handleApprovalDecision(msg.pendingActionId!, 'REJECT')}
                            className="px-2.5 py-1.5 text-[11px] font-semibold bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg transition-colors"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="text-[10px] font-semibold text-stone-500 pt-1">
                          Status: {msg.approvalStatus}
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-1.5 mt-1 text-[10px] text-[#78716C] px-1">
                  <span>{msg.timestamp}</span>
                </div>
              </div>
            ))}

            {isTyping && (
              <div className="flex items-center gap-2 text-xs text-stone-400 p-2">
                <RotateCw className="w-3.5 h-3.5 animate-spin text-[#FF6A00]" />
                <span>AI Manager is processing instruction...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Suggestions Chips */}
          <div className="px-3.5 py-2 border-t border-[#E7E0D5] bg-[#F7F5F0]/60 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
            {SUGGESTIONS.map((s, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleSend(s.prompt)}
                className="whitespace-nowrap px-2.5 py-1 text-[11px] rounded-full bg-white border border-[#E7E0D5] text-[#292524] hover:border-orange-300 hover:text-[#FF6A00] transition-colors"
              >
                {s.label}
              </button>
            ))}
          </div>

          {/* Chat Input */}
          <div className="p-3 border-t border-[#E7E0D5] bg-white">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                placeholder="Instruct AI Manager to build agents, campaigns..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                className="flex-1 px-3.5 py-2 text-xs rounded-xl bg-[#F7F5F0] border border-[#E7E0D5] text-[#292524] placeholder-[#78716C] focus:outline-none focus:ring-1 focus:ring-[#FF6A00] focus:border-[#FF6A00] transition-colors"
              />
              <button
                type="submit"
                disabled={!input.trim() || isTyping}
                className="p-2.5 rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] disabled:opacity-40 text-white shadow-sm transition-all"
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
