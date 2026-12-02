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
  History,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { AiMessageRenderer } from './AiMessageRenderer';
import { useToast } from '@/components/ui/Toast';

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
  const { toast } = useToast();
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

  const formatTime = (isoString?: string) => {
    const d = isoString ? new Date(isoString) : new Date();
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(d);
  };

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
        const formatted: ChatMessage[] = historyMessages
          .filter((m: any) => m.role === 'user' || m.role === 'assistant')
          .map((m: any) => {
            const meta =
              typeof m.metadata === 'string'
                ? JSON.parse(m.metadata || '{}')
                : m.metadata || {};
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

  const handleStartNewChat = () => {
    setConversationId(null);
    setShowConvDropdown(false);
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        sender: 'assistant',
        text: 'Started a fresh conversation. How can I help with your calling operations today?',
        timestamp: formatTime(),
      },
    ]);
  };

  const handleSwitchConversation = (conv: ConversationItem) => {
    setConversationId(conv.id);
    setShowConvDropdown(false);
    loadHistory(conv.id);
  };

  const handleSend = async (userText?: string) => {
    const textToSend = userText || input;
    if (
      !textToSend.trim() ||
      convState === 'SENDING' ||
      convState === 'PROCESSING' ||
      convState === 'TOOL_EXECUTING'
    ) {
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
      if (!res.ok) {
        throw new Error(data.error?.message || data.message || 'Error processing AI instruction');
      }

      if (data.conversationId) {
        setConversationId(data.conversationId);
      }

      setConvState('TOOL_COMPLETED');

      const aiMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        sender: 'assistant',
        text: data.reply || data.response || 'Operation completed.',
        timestamp: formatTime(),
        requiresApproval: data.requiresApproval,
        pendingActionId: data.pendingActionId,
        previewSummary: data.previewSummary,
        approvalStatus: data.requiresApproval ? 'PENDING' : undefined,
      };

      setMessages((prev) => [...prev, aiMsg]);
      setConvState('RESPONSE_READY');
      setTimeout(() => setConvState('IDLE'), 1200);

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
      toast.error(`Approval Error: ${err.message}`);
    } finally {
      setEvaluatingActionId(null);
    }
  };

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
      const dx = startPosRef.current.x - moveEvent.clientX;
      const dy = startPosRef.current.y - moveEvent.clientY;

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

  const isBusy =
    convState === 'SENDING' || convState === 'PROCESSING' || convState === 'TOOL_EXECUTING';

  return (
    <div
      style={
        isMaximized
          ? { width: 'min(95vw, 920px)', height: 'min(82vh, 760px)' }
          : { width: `${dimensions.width}px`, height: `${dimensions.height}px` }
      }
      className="fixed bottom-20 right-4 sm:right-6 z-50 max-w-[95vw] max-h-[calc(100vh-6rem)] bg-[#FFFDF8] rounded-2xl shadow-[0_20px_50px_rgba(23,21,15,0.20)] border border-[#E6DFD1] flex flex-col overflow-hidden"
    >
      {/* Resizing Drag Handles (Desktop Only) */}
      {!isMaximized && (
        <>
          <div
            onMouseDown={(e) => handleMouseDown(e, 'top')}
            className="absolute top-0 left-6 right-6 h-2 cursor-ns-resize z-50 hover:bg-[#E65C00]/20 transition-colors"
            title="Drag to resize height"
          />
          <div
            onMouseDown={(e) => handleMouseDown(e, 'left')}
            className="absolute left-0 top-6 bottom-6 w-2 cursor-ew-resize z-50 hover:bg-[#E65C00]/20 transition-colors"
            title="Drag to resize width"
          />
          <div
            onMouseDown={(e) => handleMouseDown(e, 'corner')}
            className="absolute top-0 left-0 w-4 h-4 cursor-nwse-resize z-50 flex items-center justify-center group"
            title="Drag corner to resize"
          >
            <div className="w-2 h-2 rounded-tl-sm border-t-2 border-l-2 border-stone-500 group-hover:border-[#E65C00] transition-colors" />
          </div>
        </>
      )}

      {/* Graphite Header */}
      <div className="p-3.5 bg-[#17150F] text-white flex items-center justify-between shrink-0 border-b border-[#26231E]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#E65C00]/15 border border-[#E65C00]/30 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4 text-[#E65C00]" />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs font-semibold tracking-tight text-white whitespace-nowrap">
              India Calling AI Assistant
            </h3>
            <p className="text-[11px] text-stone-400">Autonomous Voice Ops Manager</p>
          </div>
        </div>

        {/* Header Controls */}
        <div className="flex items-center gap-1 shrink-0">
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowConvDropdown(!showConvDropdown)}
              className="p-1.5 rounded-lg hover:bg-[#26231E] text-stone-400 hover:text-white transition-colors cursor-pointer"
              title="Chat History"
              aria-label="Chat History"
            >
              <History className="w-4 h-4" />
            </button>

            {showConvDropdown && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowConvDropdown(false)} />
                <div className="absolute right-0 mt-2 w-72 bg-[#FFFDF8] rounded-2xl shadow-xl border border-[#E6DFD1] p-2.5 z-50 text-[#17150F] text-xs space-y-1.5">
                  <div className="px-2 py-1 text-[10px] font-semibold text-[#6E6556] uppercase tracking-wider flex items-center justify-between border-b border-[#E6DFD1] pb-2">
                    <span>Chat History</span>
                    <button
                      type="button"
                      onClick={handleStartNewChat}
                      className="text-[#E65C00] hover:text-[#C24D00] font-semibold flex items-center gap-0.5 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>New</span>
                    </button>
                  </div>
                  <div className="max-h-56 overflow-y-auto divide-y divide-[#E6DFD1]">
                    {conversations.length === 0 ? (
                      <p className="text-[#6E6556] text-[11px] p-3 text-center">
                        No past conversations
                      </p>
                    ) : (
                      conversations.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => handleSwitchConversation(c)}
                          className={`w-full text-left p-2.5 rounded-xl text-[11px] flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                            c.id === conversationId
                              ? 'bg-[#FFF4E8] text-[#C24D00] font-semibold'
                              : 'hover:bg-[#F5F1E8] text-[#17150F]'
                          }`}
                        >
                          <span className="truncate">{c.title || 'Conversation'}</span>
                          <span className="text-[10px] text-[#6E6556] shrink-0">
                            {new Date(c.updated_at).toLocaleDateString('en-IN', {
                              timeZone: 'Asia/Kolkata',
                              month: 'short',
                              day: 'numeric',
                            })}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={handleStartNewChat}
            className="p-1.5 rounded-lg hover:bg-[#26231E] text-stone-400 hover:text-white transition-colors cursor-pointer"
            title="Start new conversation"
            aria-label="New Conversation"
          >
            <Plus className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setIsMaximized(!isMaximized)}
            className="hidden sm:inline-flex p-1.5 rounded-lg hover:bg-[#26231E] text-stone-400 hover:text-white transition-colors cursor-pointer"
            title={isMaximized ? 'Restore size' : 'Maximize window'}
            aria-label={isMaximized ? 'Restore size' : 'Maximize window'}
          >
            {isMaximized ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#26231E] text-stone-400 hover:text-white transition-colors cursor-pointer"
            aria-label="Close Assistant"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Regulatory Guardrail Banner */}
      <div className="px-3.5 py-2 bg-[#FAF7F0] border-b border-[#E6DFD1] flex items-center gap-1.5 shrink-0">
        <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-[#138A4B]" />
        <span className="text-[11px] font-medium text-[#6E6556]">
          Governed by Telecom Regulatory Authority of India (TRAI) Guardrails
        </span>
      </div>

      {/* Messages Scroll Area */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-[#F5F1E8]/60 select-text"
      >
        {loadingHistory ? (
          <div className="py-16 text-center text-xs text-[#6E6556] flex flex-col items-center justify-center gap-2">
            <RotateCw className="w-5 h-5 text-[#E65C00] animate-spin" />
            <p className="font-semibold text-[#17150F]">Restoring conversation state...</p>
            <p className="text-[11px] text-[#6E6556]">Loading historical messages</p>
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
                    ? 'bg-[#17150F] text-white'
                    : 'bg-[#FFFDF8] text-[#17150F] border border-[#E6DFD1]'
                }`}
              >
                {msg.sender === 'user' ? (
                  <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                ) : (
                  <AiMessageRenderer content={msg.text} />
                )}

                {/* Human Approval Required Card */}
                {msg.requiresApproval && msg.pendingActionId && (
                  <div className="mt-3 p-3 bg-[#FFFBEB] border border-[#FDE68A] rounded-xl space-y-2">
                    <div className="flex items-center gap-2 text-[#B45309] font-semibold text-[11px]">
                      <AlertTriangle className="w-3.5 h-3.5 text-[#D97706]" />
                      <span>Human Approval Required</span>
                    </div>
                    {msg.previewSummary && (
                      <p className="text-[11px] text-[#17150F]">{msg.previewSummary}</p>
                    )}
                    {msg.approvalStatus === 'PENDING' ? (
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleApprovalDecision(msg.pendingActionId!, 'APPROVE')}
                          disabled={evaluatingActionId === msg.pendingActionId}
                          className="px-3 py-1 bg-[#138A4B] hover:bg-[#0F7240] text-white rounded-lg font-semibold text-[11px] flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApprovalDecision(msg.pendingActionId!, 'REJECT')}
                          disabled={evaluatingActionId === msg.pendingActionId}
                          className="px-3 py-1 bg-[#F5F1E8] hover:bg-[#E6DFD1] text-[#17150F] border border-[#E6DFD1] rounded-lg font-semibold text-[11px] transition-colors cursor-pointer disabled:opacity-50"
                        >
                          Reject
                        </button>
                      </div>
                    ) : (
                      <div className="text-[11px] font-semibold text-[#6E6556] pt-1">
                        Status: {msg.approvalStatus}
                      </div>
                    )}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1.5 mt-1 text-[10px] text-[#6E6556] px-1">
                <span>{msg.timestamp}</span>
              </div>
            </div>
          ))
        )}

        {/* Live Conversation State Indicator */}
        {isBusy && (
          <div className="flex items-center gap-2 text-xs text-[#6E6556] p-2.5 rounded-xl bg-[#FFFDF8] border border-[#E6DFD1] w-fit">
            <RotateCw className="w-3.5 h-3.5 animate-spin text-[#E65C00]" />
            <span className="font-medium text-[#17150F]">
              {convState === 'SENDING' && 'Sending instruction...'}
              {convState === 'PROCESSING' && 'AI Manager is analyzing request...'}
              {convState === 'TOOL_EXECUTING' && 'Executing operations & verifying records...'}
            </span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Quick Suggestions Chips */}
      <div className="px-3.5 py-2 border-t border-[#E6DFD1] bg-[#FFFDF8] flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
        {SUGGESTIONS.map((s, idx) => (
          <button
            key={idx}
            type="button"
            disabled={isBusy}
            onClick={() => handleSend(s.prompt)}
            className="whitespace-nowrap px-3 py-1 text-[11px] font-medium rounded-full bg-[#F5F1E8] border border-[#E6DFD1] text-[#17150F] hover:text-[#C24D00] hover:border-[#FCD9B6] hover:bg-[#FFF4E8] transition-colors disabled:opacity-40 cursor-pointer"
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Chat Input Form */}
      <div className="p-3 border-t border-[#E6DFD1] bg-[#FFFDF8] shrink-0">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            placeholder={
              isBusy
                ? 'AI Manager is processing...'
                : 'Instruct AI Manager (e.g. check billing, create campaign)...'
            }
            value={input}
            disabled={isBusy}
            onChange={(e) => setInput(e.target.value)}
            className="flex-1 px-3.5 py-2 text-xs rounded-[10px] bg-[#FFFDF8] border border-[#E6DFD1] text-[#17150F] placeholder-[#A3998A] focus:outline-none focus:ring-2 focus:ring-[#E65C00] transition-colors disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={!input.trim() || isBusy}
            className="p-2.5 rounded-[10px] bg-[#E65C00] hover:bg-[#C24D00] disabled:opacity-40 text-white transition-colors cursor-pointer active:scale-95"
            title="Send Message"
            aria-label="Send Message"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
}
