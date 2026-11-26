'use client';

import React, { useState, useMemo } from 'react';
import { Bot, User, Copy, Check, MessageSquare, Volume2 } from 'lucide-react';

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

  // Prefix matching regex
  // Matches: assistant:, agent:, bot:, ai:, system: vs user:, customer:, lead:, caller:, human:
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
      // Continuation line for previous speaker
      currentTurn.text += '\n' + line;
    } else {
      // No prefix on first line - fallback single turn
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

      // Check role/speaker properties
      const role = (item.role || item.speaker || item.sender || '').toLowerCase();
      if (['user', 'customer', 'lead', 'caller', 'human'].includes(role)) {
        speaker = 'customer';
      } else {
        speaker = 'agent';
      }

      // Check content properties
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

  // Parse turns with memoization
  const turns = useMemo(() => {
    if (transcriptJson && Array.isArray(transcriptJson) && transcriptJson.length > 0) {
      const normalized = normalizeTranscriptJson(transcriptJson);
      if (normalized.length > 0) return normalized;
    }
    return parseTranscriptText(transcriptText);
  }, [transcriptText, transcriptJson]);

  const rawFullText = useMemo(() => {
    if (transcriptText) return transcriptText;
    return turns.map((t) => `${t.speaker === 'agent' ? agentName : customerName}: ${t.text}`).join('\n\n');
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
      <div className={`p-6 text-center rounded-xl bg-neutral-50/70 border border-neutral-200/80 ${className}`}>
        <MessageSquare className="w-8 h-8 text-neutral-400 mx-auto mb-2 opacity-80" />
        <p className="text-xs font-medium text-neutral-600">No conversation transcript recorded for this call.</p>
        <p className="text-[11px] text-neutral-400 mt-0.5">
          Transcripts are automatically generated once speech is processed.
        </p>
      </div>
    );
  }

  return (
    <div className={`flex flex-col bg-neutral-50/50 rounded-xl border border-neutral-200 overflow-hidden ${className}`}>
      {/* Header bar */}
      <div className="px-3.5 py-2 bg-white border-b border-neutral-200 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold text-neutral-700 uppercase tracking-wider flex items-center gap-1.5">
            <MessageSquare className="w-3.5 h-3.5 text-neutral-500" />
            Dialogue ({turns.length} turns)
          </span>
        </div>

        {showCopyButton && (
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-neutral-600 hover:text-neutral-900 bg-neutral-100 hover:bg-neutral-200/80 rounded-md transition-colors"
            title="Copy full transcript"
          >
            {copied ? (
              <>
                <Check className="w-3 h-3 text-emerald-600" />
                <span className="text-emerald-700">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3 text-neutral-500" />
                <span>Copy</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Message List */}
      <div className={`p-4 overflow-y-auto space-y-3.5 ${maxHeight} divide-y-0`}>
        {turns.map((turn, index) => {
          const isAgent = turn.speaker === 'agent';

          return (
            <div
              key={turn.id || index}
              className={`flex items-start gap-2.5 ${isAgent ? 'justify-start' : 'justify-end'}`}
            >
              {/* Agent Avatar */}
              {isAgent && (
                <div
                  className="w-7 h-7 rounded-full bg-neutral-100 border border-neutral-300 text-neutral-700 flex items-center justify-center shrink-0 shadow-xs mt-0.5"
                  title={agentName}
                >
                  <Bot className="w-3.5 h-3.5 text-brand" />
                </div>
              )}

              {/* Message Bubble */}
              <div
                className={`flex flex-col max-w-[85%] sm:max-w-[78%] ${
                  isAgent ? 'items-start' : 'items-end'
                }`}
              >
                {/* Speaker Label */}
                <div className="flex items-center gap-1.5 mb-1 px-1">
                  <span className="text-[10px] font-semibold text-neutral-500">
                    {isAgent ? agentName : customerName}
                  </span>
                  {turn.time && (
                    <span className="text-[9px] text-neutral-400 font-mono">
                      {turn.time}
                    </span>
                  )}
                </div>

                <div
                  className={`px-3.5 py-2.5 text-xs leading-relaxed break-words whitespace-pre-wrap rounded-2xl ${
                    isAgent
                      ? 'bg-white text-neutral-800 border border-neutral-200/90 shadow-xs rounded-tl-xs'
                      : 'bg-[#FF6A00] text-white font-medium shadow-xs rounded-tr-xs selection:bg-orange-700'
                  }`}
                  style={{ wordBreak: 'break-word' }}
                >
                  {turn.text}
                </div>
              </div>

              {/* Customer Avatar */}
              {!isAgent && (
                <div
                  className="w-7 h-7 rounded-full bg-neutral-200 border border-neutral-300 text-neutral-700 flex items-center justify-center shrink-0 shadow-xs mt-0.5"
                  title={customerName}
                >
                  <User className="w-3.5 h-3.5 text-neutral-600" />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
