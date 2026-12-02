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
 * Normalizes various JSON transcript structures (Voice engine, Groq, custom format)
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
        className={`px-6 py-10 text-center rounded-2xl bg-[#FAF7F0] border border-dashed border-[#D6CCB9] ${className}`}
      >
        <MessageSquare className="w-6 h-6 text-[#A3998A] mx-auto mb-2.5" aria-hidden="true" />
        <p className="text-sm font-medium text-[#17150F]">No transcript for this call</p>
        <p className="text-xs text-[#6E6556] mt-1">
          Transcripts appear once the provider has processed the call audio.
        </p>
      </div>
    );
  }

  return (
    <div
      className={`flex flex-col bg-[#FFFDF8] rounded-2xl border border-[#E6DFD1] overflow-hidden ${className}`}
    >
      <div className="px-4 py-2.5 border-b border-[#E6DFD1] flex items-center justify-between gap-3">
        <span className="text-xs font-medium text-[#6E6556] flex items-center gap-1.5">
          <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="tabular-nums">
            {turns.length} {turns.length === 1 ? 'turn' : 'turns'}
          </span>
        </span>

        {showCopyButton && (
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 h-7 px-2.5 text-xs font-medium text-[#17150F] rounded-lg border border-[#E6DFD1] bg-[#FFFDF8] hover:bg-[#F5F1E8] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
            title="Copy full transcript"
            aria-live="polite"
          >
            {copied ? (
              <>
                <Check className="w-3 h-3 text-[#138A4B]" aria-hidden="true" />
                <span className="text-[#138A4B]">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3 text-[#6E6556]" aria-hidden="true" />
                <span>Copy transcript</span>
              </>
            )}
          </button>
        )}
      </div>

      <ol className={`px-4 py-5 overflow-y-auto space-y-4 bg-[#FAF7F0]/60 ${maxHeight}`} aria-label="Conversation">
        {turns.map((turn, index) => {
          const isAgent = turn.speaker === 'agent';

          return (
            <li
              key={turn.id || index}
              className={`flex items-start gap-2.5 ${isAgent ? 'justify-start' : 'justify-end'}`}
            >
              {isAgent && (
                <div
                  className="w-7 h-7 rounded-full bg-[#17150F] flex items-center justify-center shrink-0 mt-5"
                  title={agentName}
                  aria-hidden="true"
                >
                  <Bot className="w-3.5 h-3.5 text-[#FFFDF8]" />
                </div>
              )}

              <div
                className={`flex flex-col max-w-[85%] sm:max-w-[78%] ${
                  isAgent ? 'items-start' : 'items-end'
                }`}
              >
                <div className="flex items-center gap-2 mb-1 px-1">
                  <span className="text-xs font-medium text-[#6E6556]">
                    {isAgent ? agentName : customerName}
                  </span>
                  {turn.time && (
                    <span className="text-[11px] text-[#A3998A] tabular-nums">{turn.time}</span>
                  )}
                </div>

                <div
                  className={`px-3.5 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap rounded-2xl ${
                    isAgent
                      ? 'bg-[#FFFDF8] text-[#17150F] border border-[#E6DFD1] rounded-tl-md'
                      : 'bg-[#FFF4E8] text-[#17150F] border border-[#FCD9B6] rounded-tr-md'
                  }`}
                  style={{ wordBreak: 'break-word' }}
                >
                  {turn.text}
                </div>
              </div>

              {!isAgent && (
                <div
                  className="w-7 h-7 rounded-full bg-[#EDE6D8] border border-[#D6CCB9] flex items-center justify-center shrink-0 mt-5"
                  title={customerName}
                  aria-hidden="true"
                >
                  <User className="w-3.5 h-3.5 text-[#6E6556]" />
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
