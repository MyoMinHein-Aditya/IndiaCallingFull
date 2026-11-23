'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Sparkles,
  X,
  Send,
  RotateCw,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Plus,
  MessageSquare,
  ChevronDown,
  Maximize2,
  Minimize2,
  Trash2,
} from 'lucide-react';
import { AiMessageRenderer } from './AiMessageRenderer';

type ConversationState =
  | 'IDLE'
  | 'SENDING'
  | 'PROCESSING'
  | 'TOOL_EXECUTING'
  | 'TOOL_COMPLETED'
  | 'TOOL_FAILED'
  | 'RESPONSE_READY';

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

interface ConversationItem {
  id: string;
  title: string;
  status: string;
  updated_at: string;
  created_at: string;
}

const SUGGESTIONS = [
  { label: 'Check Billing Ledger', prompt: 'Show me my current billing and usage summary.' },
  { label: 'Create Real Estate Agent', prompt: 'Create a Hindi female real estate outbound calling agent for Project A.' },
  { label: 'Create Outbound Campaign', prompt: 'Create an outbound campaign using an existing agent.' },
  { label: 'Analyze Last Campaign', prompt: 'Analyze my previous campaign.' },
];

export interface AIAssistantModalProps {
  onClose: () => void;
}

const DEFAULT_WIDTH = 440;
const DEFAULT_HEIGHT = 600;
const MIN_WIDTH = 360;
const MAX_WIDTH = 800;
const MIN_HEIGHT = 460;
const MAX_HEIGHT = 850;

export default function AIAssistantModal({ onClose }: AIAssistantModalProps) {
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [showConvDropdown, setShowConvDropdown] = useState(false);
  const [convState, setConvState] = useState<ConversationState>('IDLE');
  const [loadingHistory, setLoadingHistory] = useState(true);

  // Resizable state
  const [dimensions, setDimensions] = useState({ width: DEFAULT_WIDTH, height: DEFAULT_HEIGHT });
  const [isMaximized, setIsMaximized] = useState(false);
  const isResizingRef = useRef<'corner' | 'top' | 'left' | null>(null);
  const startPosRef = useRef({ x: 0, y: 0, w: DEFAULT_WIDTH, h: DEFAULT_HEIGHT });

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [evaluatingActionId, setEvaluatingActionId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const userScrolledUpRef = useRef(false);

  // Smart scroll: only scroll if user hasn't explicitly scrolled up
  const scrollToBottom = useCallback((force = false) => {
    if (force || !userScrolledUpRef.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, []);

  const handleScroll = () => {
    if (!scrollContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
    const isAtBottom = scrollHeight - scrollTop - clientHeight < 60;
    userScrolledUpRef.current = !isAtBottom;
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, convState, scrollToBottom]);

  // Format timestamps nicely
  const formatTime = (isoString?: string) => {
    const d = isoString ? new Date(isoString) : new Date();
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(d);
  };

  // 1. Load active conversation history on mount
  const loadHistory = useCallback(async (targetConvId?: string) => {
    try {
      setLoadingHistory(true);
      const url = targetConvId
        ? `/api/ai-manager/history?conversationId=${encodeURIComponent(targetConvId)}`
        : '/api/ai-manager/history';

      const res = await fetch(url);
      if (!res.ok) throw new Error('Failed to load conversation history');
      const data = await res.json();

      if (data.conversations) {
        setConversations(data.conversations);
      }

      const activeConv = data.conversation || data.activeConversation;
      const historyMessages = data.messages || [];

      if (activeConv) {
        setConversationId(activeConv.id);
      }

      if (historyMessages.length > 0) {
        // Map raw DB messages into ChatMessage format
        const formatted: ChatMessage[] = historyMessages
          .filter((m: any) => m.role === 'user' || m.role === 'assistant')
          .map((m: any) => {
            const meta = typeof m.metadata === 'string' ? JSON.parse(m.metadata || '{}') : m.metadata || {};
            return {
              id: m.id,
              sender: m.role as 'user' | 'assistant',
              text: m.content || '',
              timestamp: formatTime(m.created_at),
              requiresApproval: Boolean(meta.requiresApproval),
              pendingActionId: meta.pendingActionId,
              previewSummary: meta.previewSummary,
              approvalStatus: meta.requiresApproval ? (meta.approvalStatus || 'PENDING') : undefined,
            };
          });
        setMessages(formatted);
      } else {
        // Fresh welcome message
        setMessages([
          {
            id: 'welcome',
            sender: 'assistant',
            text: "Namaste! I am your India Calling AI Manager.\n\nI can configure Indic voice agents, launch compliance-checked campaigns, analyze call performance, query your knowledge base, and check billing. How can I assist your calling operations today?",
            timestamp: formatTime(),
          },
        ]);
      }
    } catch {
      // Fallback welcome message
      setMessages([
        {
          id: 'welcome',
          sender: 'assistant',
          text: "Namaste! I am your India Calling AI Manager. I can configure Indic voice agents, launch campaigns, analyze calls, and check billing. How can I help today?",
          timestamp: formatTime(),
        },
      ]);
    } finally {
      setLoadingHistory(false);
      setTimeout(() => scrollToBottom(true), 100);
    }
  }, [scrollToBottom]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  // 2. Start a new conversation
  const handleStartNewChat = () => {
    setConversationId(null);
    setShowConvDropdown(false);
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        sender: 'assistant',
        text: "Started a fresh conversation. How can I help with your calling operations today?",
        timestamp: formatTime(),
      },
    ]);
  };

  // 3. Switch conversation
  const handleSwitchConversation = (conv: ConversationItem) => {
    setConversationId(conv.id);
    setShowConvDropdown(false);
    loadHistory(conv.id);
  };

  // 4. Send Message Handler
  const handleSend = async (userText?: string) => {
    const textToSend = userText || input;
    if (!textToSend.trim() || convState === 'SENDING' || convState === 'PROCESSING' || convState === 'TOOL_EXECUTING') {
      return;
    }

    const clean = textToSend.trim();
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: clean,
      timestamp: formatTime(),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!userText) setInput('');
    setConvState('SENDING');
    userScrolledUpRef.current = false;

    // Transition to processing after brief send state
    setTimeout(() => {
      setConvState((prev) => (prev === 'SENDING' ? 'TOOL_EXECUTING' : prev));
    }, 400);

    try {
      const res = await fetch('/api/ai-manager/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: clean,
          conversationId: conversationId || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || data.message || 'Error processing AI instruction');

      if (data.conversationId) {
        setConversationId(data.conversationId);
      }

      setConvState('TOOL_COMPLETED');

      const aiMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        sender: 'assistant',
        text: data.reply || data.response || "Operation completed.",
        timestamp: formatTime(),
        requiresApproval: data.requiresApproval,
        pendingActionId: data.pendingActionId,
        previewSummary: data.previewSummary,
        approvalStatus: data.requiresApproval ? 'PENDING' : undefined,
      };

      setMessages((prev) => [...prev, aiMsg]);
      setConvState('RESPONSE_READY');
      setTimeout(() => setConvState('IDLE'), 1200);

      // Refresh conversation list in background
      fetch('/api/ai-manager/history')
        .then((r) => r.json())
        .then((d) => {
          if (d.conversations) setConversations(d.conversations);
        })
        .catch(() => {});
    } catch (err: any) {
      setConvState('TOOL_FAILED');
      const errMsg: ChatMessage = {
        id: `err-${Date.now()}`,
        sender: 'assistant',
        text: `### Notice\n\nI was unable to complete this operation: **${err.message || 'Service temporarily unavailable'}**.\n\nPlease verify your request or try again in a moment.`,
        timestamp: formatTime(),
      };
      setMessages((prev) => [...prev, errMsg]);
      setTimeout(() => setConvState('IDLE'), 2000);
    }
  };

  // 5. Human Approval Decision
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
        text:
          decision === 'APPROVE'
            ? `### Operation Approved\n\n${data.resultSummary || 'The sensitive operation was approved and executed successfully.'}`
            : '### Operation Cancelled\n\nThe operation was cancelled as requested. No records were modified.',
        timestamp: formatTime(),
      };
      setMessages((prev) => [...prev, followUpMsg]);
    } catch (err: any) {
      alert(`Approval Error: ${err.message}`);
    } finally {
      setEvaluatingActionId(null);
    }
  };

  // 6. Interactive Drag Resizing Handlers
  const handleMouseDown = (e: React.MouseEvent, direction: 'corner' | 'top' | 'left') => {
    e.preventDefault();
    isResizingRef.current = direction;
    startPosRef.current = {
      x: e.clientX,
      y: e.clientY,
      w: dimensions.width,
      h: dimensions.height,
    };

    const handleMouseMove = (moveEvent: MouseEvent) => {
      if (!isResizingRef.current) return;
      const dx = startPosRef.current.x - moveEvent.clientX; // Dragging left increases width
      const dy = startPosRef.current.y - moveEvent.clientY; // Dragging up increases height

      setDimensions((prev) => {
        let newW = prev.width;
        let newH = prev.height;

        if (isResizingRef.current === 'corner' || isResizingRef.current === 'left') {
          newW = Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, startPosRef.current.w + dx));
        }
        if (isResizingRef.current === 'corner' || isResizingRef.current === 'top') {
          newH = Math.max(MIN_HEIGHT, Math.min(MAX_HEIGHT, startPosRef.current.h + dy));
        }

        return { width: newW, height: newH };
      });
    };

    const handleMouseUp = () => {
      isResizingRef.current = null;
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  const isBusy = convState === 'SENDING' || convState === 'PROCESSING' || convState === 'TOOL_EXECUTING';

  return (
    <div
      style={
        isMaximized
          ? { width: '95vw', height: '90vh' }
          : { width: `${dimensions.width}px`, height: `${dimensions.height}px` }
      }
      className="fixed bottom-20 right-4 sm:right-6 z-[80] max-w-[95vw] max-h-[90vh] bg-white rounded-3xl shadow-2xl border border-slate-200/90 flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150 select-none"
    >
      {/* Resizing Drag Handles (Desktop Only) */}
      {!isMaximized && (
        <>
          {/* Top Edge Handle */}
          <div
            onMouseDown={(e) => handleMouseDown(e, 'top')}
            className="absolute top-0 left-6 right-6 h-2 cursor-ns-resize z-50 hover:bg-[#FF6A00]/20 transition-colors"
            title="Drag to resize height"
          />
          {/* Left Edge Handle */}
          <div
            onMouseDown={(e) => handleMouseDown(e, 'left')}
            className="absolute left-0 top-6 bottom-6 w-2 cursor-ew-resize z-50 hover:bg-[#FF6A00]/20 transition-colors"
            title="Drag to resize width"
          />
          {/* Top-Left Corner Handle */}
          <div
            onMouseDown={(e) => handleMouseDown(e, 'corner')}
            className="absolute top-0 left-0 w-4 h-4 cursor-nwse-resize z-50 flex items-center justify-center group"
            title="Drag corner to resize"
          >
            <div className="w-2 h-2 rounded-tl-sm border-t-2 border-l-2 border-slate-400 group-hover:border-[#FF6A00] transition-colors" />
          </div>
        </>
      )}

      {/* Header */}
      <div className="p-3.5 bg-[#0F172A] text-white flex items-center justify-between shrink-0 border-b border-slate-800">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-2xl bg-orange-500/10 border border-orange-500/30 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4 text-[#FF6A00]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-bold tracking-tight text-white truncate">
                India Calling AI Manager
              </h3>
              <span className="px-1.5 py-0.5 text-[9px] font-extrabold rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                STATEFUL
              </span>
            </div>
            <p className="text-[10px] text-slate-400 truncate">Autonomous Voice Ops Manager</p>
          </div>
        </div>

        {/* Header Controls: Conversations Switcher, Maximize, Close */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Conversation Switcher Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowConvDropdown(!showConvDropdown)}
              className="px-2 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer"
              title="Switch conversation"
            >
              <MessageSquare className="w-3 h-3 text-[#FF6A00]" />
              <span className="hidden sm:inline">Chats</span>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            {showConvDropdown && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowConvDropdown(false)} />
                <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-xl border border-slate-200 p-2 z-50 text-slate-900 text-xs space-y-1 animate-in fade-in zoom-in-95">
                  <div className="px-2 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between">
                    <span>Conversations</span>
                    <button
                      type="button"
                      onClick={handleStartNewChat}
                      className="text-[#FF6A00] hover:underline font-bold flex items-center gap-0.5 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>New</span>
                    </button>
                  </div>
                  <div className="max-h-48 overflow-y-auto divide-y divide-slate-100">
                    {conversations.length === 0 ? (
                      <p className="text-slate-400 text-[11px] p-2 text-center">No past conversations</p>
                    ) : (
                      conversations.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => handleSwitchConversation(c)}
                          className={`w-full text-left p-2 rounded-xl text-[11px] flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                            c.id === conversationId ? 'bg-orange-50 text-[#FF6A00] font-bold' : 'hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <span className="truncate">{c.title || 'Conversation'}</span>
                          <span className="text-[9px] text-slate-400 shrink-0">
                            {new Date(c.updated_at).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* New Chat Button */}
          <button
            type="button"
            onClick={handleStartNewChat}
            className="p-1.5 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
            title="Start new conversation"
            aria-label="New Conversation"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>

          {/* Maximize Toggle */}
          <button
            type="button"
            onClick={() => setIsMaximized(!isMaximized)}
            className="hidden sm:inline-flex p-1.5 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
            title={isMaximized ? 'Restore size' : 'Maximize window'}
          >
            {isMaximized ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>

          {/* Close Button */}
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
            aria-label="Close Assistant"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Regulatory Guardrail Banner */}
      <div className="px-3.5 py-1.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-[11px] text-slate-600 shrink-0">
        <div className="flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
          <span className="text-[10px] font-medium">TRAI 09:00 - 21:00 IST Guardrails Active</span>
        </div>
        {conversationId && (
          <span className="text-[9px] text-slate-400 font-mono">
            ID: {conversationId.slice(0, 8)}...
          </span>
        )}
      </div>

      {/* Messages Scroll Area */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-slate-50/50"
      >
        {loadingHistory ? (
          <div className="py-16 text-center text-xs text-slate-500 flex flex-col items-center justify-center gap-2">
            <RotateCw className="w-5 h-5 text-[#FF6A00] animate-spin" />
            <p className="font-semibold text-slate-700">Restoring conversation state...</p>
            <p className="text-[10px] text-slate-400">Loading historical messages from PostgreSQL</p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[90%] sm:max-w-[85%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed ${
                  msg.sender === 'user'
                    ? 'bg-[#0F172A] text-white shadow-xs'
                    : 'bg-white text-slate-900 border border-slate-200/90 shadow-2xs'
                }`}
              >
                {msg.sender === 'user' ? (
                  <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                ) : (
                  <AiMessageRenderer content={msg.text} />
                )}

                {/* Human Approval Required Card */}
                {msg.requiresApproval && msg.pendingActionId && (
                  <div className="mt-3 p-3 bg-amber-50/80 border border-amber-200 rounded-xl space-y-2">
                    <div className="flex items-center gap-2 text-amber-900 font-bold text-[11px]">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                      <span>Human Approval Required</span>
                    </div>
                    {msg.previewSummary && (
                      <p className="text-[11px] text-slate-700">{msg.previewSummary}</p>
                    )}
                    {msg.approvalStatus === 'PENDING' ? (
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleApprovalDecision(msg.pendingActionId!, 'APPROVE')}
                          disabled={evaluatingActionId === msg.pendingActionId}
                          className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-[11px] flex items-center gap-1 shadow-xs transition-colors cursor-pointer"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApprovalDecision(msg.pendingActionId!, 'REJECT')}
                          disabled={evaluatingActionId === msg.pendingActionId}
                          className="px-3 py-1 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-lg font-semibold text-[11px] transition-colors cursor-pointer"
                        >
                          Reject
                        </button>
                      </div>
                    ) : (
                      <div className="text-[10px] font-semibold text-slate-500 pt-1">
                        Status: {msg.approvalStatus}
                      </div>
                    )}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1.5 mt-1 text-[10px] text-slate-400 px-1">
                <span>{msg.timestamp}</span>
              </div>
            </div>
          ))
        )}

        {/* Live Conversation State Indicator */}
        {isBusy && (
          <div className="flex items-center gap-2 text-xs text-slate-500 p-2.5 rounded-2xl bg-white border border-slate-200/80 shadow-2xs w-fit animate-in fade-in duration-150">
            <RotateCw className="w-3.5 h-3.5 animate-spin text-[#FF6A00]" />
            <span className="font-medium text-slate-700">
              {convState === 'SENDING' && 'Sending instruction...'}
              {convState === 'PROCESSING' && 'AI Manager is analyzing request...'}
              {convState === 'TOOL_EXECUTING' && 'Executing operations & verifying records...'}
            </span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Quick Suggestions Chips */}
      <div className="px-3.5 py-2 border-t border-slate-100 bg-white flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0">
        {SUGGESTIONS.map((s, idx) => (
          <button
            key={idx}
            type="button"
            disabled={isBusy}
            onClick={() => handleSend(s.prompt)}
            className="whitespace-nowrap px-3 py-1 text-[11px] rounded-full bg-slate-50 border border-slate-200 text-slate-700 hover:text-slate-900 hover:border-slate-400 hover:bg-slate-100 transition-colors disabled:opacity-40 cursor-pointer"
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Fixed Chat Input Form at Bottom */}
      <div className="p-3 border-t border-slate-100 bg-white shrink-0">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            placeholder={isBusy ? 'AI Manager is processing...' : 'Instruct AI Manager (e.g. check billing, create campaign)...'}
            value={input}
            disabled={isBusy}
            onChange={(e) => setInput(e.target.value)}
            className="flex-1 px-3.5 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-orange-500 transition-colors disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={!input.trim() || isBusy}
            className="p-2.5 rounded-xl bg-[#0F172A] hover:bg-slate-900 disabled:opacity-40 text-white shadow-xs transition-all cursor-pointer active:scale-95"
            title="Send Message"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
}
