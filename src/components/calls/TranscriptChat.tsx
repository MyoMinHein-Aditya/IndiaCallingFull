'use client';

import React, { useState, useMemo } from 'react';
import { Bot, User, Copy, Check, MessageSquare } from 'lucide-react';

export interface TranscriptTurn {
  id?: string | number;
  speaker: 'agent' | 'customer';
  role?: string;
  name?: string;
  text: string;
  time?: string | null;
}

interface TranscriptChatProps {
  transcriptText?: string | null;
  transcriptJson?: any[] | null;
  agentName?: string;
  customerName?: string;
  maxHeight?: string;
  showCopyButton?: boolean;
  className?: string;
}

/**
 * Parses raw transcript text into structured conversation turns.
 * Handles prefixes like "assistant:", "user:", "agent:", "customer:", "bot:", "caller:".
 * Preserves multi-line sentences and exact Hindi (Devanagari) & English words.
 */
export function parseTranscriptText(rawText: string | null | undefined): TranscriptTurn[] {
  if (!rawText || typeof rawText !== 'string') return [];

  const trimmed = rawText.trim();
  if (!trimmed) return [];

  // If text already looks like a JSON array string
  if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return normalizeTranscriptJson(parsed);
      }
    } catch {
      // Continue to line parsing if JSON parse fails
    }
  }

  const lines = trimmed.split(/\r?\n/);
  const turns: TranscriptTurn[] = [];
  let currentTurn: TranscriptTurn | null = null;

  const prefixRegex = /^(assistant|agent|bot|ai|user|customer|lead|caller|human)\s*:\s*(.*)$/i;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const match = line.match(prefixRegex);
    if (match) {
      if (currentTurn) {
        turns.push(currentTurn);
      }
      const roleRaw = match[1].toLowerCase();
      const content = match[2].trim();
      const isAgent = ['assistant', 'agent', 'bot', 'ai'].includes(roleRaw);

      currentTurn = {
        id: turns.length + 1,
        speaker: isAgent ? 'agent' : 'customer',
        role: isAgent ? 'AI Assistant' : 'Customer',
        text: content,
      };
    } else if (currentTurn) {
      currentTurn.text += '\n' + line;
    } else {
      currentTurn = {
        id: turns.length + 1,
        speaker: 'agent',
        role: 'AI Assistant',
        text: line,
      };
    }
  }

  if (currentTurn) {
    turns.push(currentTurn);
  }

  return turns;
}

/**
 * Normalizes various JSON transcript structures (Bolna, Groq, custom format)
 */
export function normalizeTranscriptJson(jsonArray: any[]): TranscriptTurn[] {
  if (!Array.isArray(jsonArray)) return [];

  return jsonArray
    .map((item, index) => {
      if (!item) return null;

      let speaker: 'agent' | 'customer' = 'agent';
      let text = '';
      let time: string | null = null;

      if (typeof item === 'string') {
        const parsed = parseTranscriptText(item);
        return parsed[0] || null;
      }

      const role = (item.role || item.speaker || item.sender || '').toLowerCase();
      if (['user', 'customer', 'lead', 'caller', 'human'].includes(role)) {
        speaker = 'customer';
      } else {
        speaker = 'agent';
      }

      text = item.content || item.message || item.text || item.dialogue || '';
      time = item.time || item.timestamp || item.offset || null;

      if (!text || typeof text !== 'string') return null;

      return {
        id: item.id || index + 1,
        speaker,
        role: speaker === 'agent' ? 'AI Assistant' : 'Customer',
        text: text.trim(),
        time,
      };
    })
    .filter((turn): turn is TranscriptTurn => turn !== null && turn.text.length > 0);
}

export default function TranscriptChat({
  transcriptText,
  transcriptJson,
  agentName = 'AI Voice Agent',
  customerName = 'Customer',
  maxHeight = 'max-h-96',
  showCopyButton = true,
  className = '',
}: TranscriptChatProps) {
  const [copied, setCopied] = useState(false);

  const turns = useMemo(() => {
    if (transcriptJson && Array.isArray(transcriptJson) && transcriptJson.length > 0) {
      const normalized = normalizeTranscriptJson(transcriptJson);
      if (normalized.length > 0) return normalized;
    }
    return parseTranscriptText(transcriptText);
  }, [transcriptText, transcriptJson]);

  const rawFullText = useMemo(() => {
    if (transcriptText) return transcriptText;
    return turns
      .map((t) => `${t.speaker === 'agent' ? agentName : customerName}: ${t.text}`)
      .join('\n\n');
  }, [transcriptText, turns, agentName, customerName]);

  const handleCopy = async () => {
    if (!rawFullText) return;
    try {
      await navigator.clipboard.writeText(rawFullText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy transcript', err);
    }
  };

  if (turns.length === 0) {
    return (
      <div
        className={`p-6 text-center rounded-2xl bg-[#FAFAFA] border border-[#E4E4E7] ${className}`}
      >
        <MessageSquare className="w-7 h-7 text-[#71717A] mx-auto mb-2 opacity-75" />
        <p className="text-xs font-medium text-[#18181B]">
          No conversation transcript recorded for this call.
        </p>
        <p className="text-[11px] text-[#71717A] mt-0.5">
          Transcripts are automatically generated once speech is processed.
        </p>
      </div>
    );
  }

  return (
    <div
      className={`flex flex-col bg-[#FAFAFA] rounded-2xl border border-[#E4E4E7] overflow-hidden ${className}`}
    >
      {/* Header bar */}
      <div className="px-4 py-2.5 bg-white border-b border-[#E4E4E7] flex items-center justify-between">
        <span className="text-[11px] font-semibold text-[#18181B] uppercase tracking-wider flex items-center gap-1.5">
          <MessageSquare className="w-3.5 h-3.5 text-[#EA580C]" />
          Dialogue ({turns.length} turns)
        </span>

        {showCopyButton && (
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-[#18181B] bg-[#F4F4F5] hover:bg-[#E4E4E7] rounded-lg transition-colors"
            title="Copy full transcript"
          >
            {copied ? (
              <>
                <Check className="w-3 h-3 text-[#16A34A]" />
                <span className="text-[#16A34A]">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3 text-[#71717A]" />
                <span>Copy</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Message List: AI Graphite/Neutral vs Customer Soft-Orange/White */}
      <div className={`p-4 overflow-y-auto space-y-3.5 ${maxHeight}`}>
        {turns.map((turn, index) => {
          const isAgent = turn.speaker === 'agent';

          return (
            <div
              key={turn.id || index}
              className={`flex items-start gap-2.5 ${isAgent ? 'justify-start' : 'justify-end'}`}
            >
              {isAgent && (
                <div
                  className="w-7 h-7 rounded-full bg-[#18181B] text-white flex items-center justify-center shrink-0 mt-0.5 shadow-xs"
                  title={agentName}
                >
                  <Bot className="w-3.5 h-3.5 text-[#FED7AA]" />
                </div>
              )}

              <div
                className={`flex flex-col max-w-[85%] sm:max-w-[78%] ${
                  isAgent ? 'items-start' : 'items-end'
                }`}
              >
                <div className="flex items-center gap-1.5 mb-1 px-1">
                  <span className="text-[10px] font-semibold text-[#71717A]">
                    {isAgent ? agentName : customerName}
                  </span>
                  {turn.time && (
                    <span className="text-[10px] text-[#71717A] font-mono">
                      {turn.time}
                    </span>
                  )}
                </div>

                <div
                  className={`px-3.5 py-2.5 text-xs leading-relaxed break-words whitespace-pre-wrap rounded-2xl ${
                    isAgent
                      ? 'bg-[#F4F4F5] text-[#18181B] border border-[#E4E4E7] rounded-tl-xs'
                      : 'bg-[#FFF7ED] text-[#18181B] border border-[#FED7AA] rounded-tr-xs shadow-2xs'
                  }`}
                  style={{ wordBreak: 'break-word' }}
                >
                  {turn.text}
                </div>
              </div>

              {!isAgent && (
                <div
                  className="w-7 h-7 rounded-full bg-[#EA580C] text-white flex items-center justify-center shrink-0 mt-0.5 shadow-xs"
                  title={customerName}
                >
                  <User className="w-3.5 h-3.5" />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
