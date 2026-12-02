'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpRight, Megaphone, Bot, CreditCard } from 'lucide-react';

interface AiMessageRendererProps {
  content: string;
}

export function AiMessageRenderer({ content }: AiMessageRendererProps) {
  if (!content) return null;

  const lines = content.split('\n');
  const renderedElements: React.ReactNode[] = [];
  let tableRows: string[] = [];
  let inTable = false;

  const flushTable = () => {
    if (tableRows.length === 0) return;
    const headerRow = tableRows[0];
    const dataRows = tableRows.slice(2);

    const parseCells = (row: string) =>
      row
        .split('|')
        .slice(1, -1)
        .map((c) => c.trim());

    const headers = parseCells(headerRow);

    renderedElements.push(
      <div
        key={`table-${renderedElements.length}`}
        className="my-2.5 overflow-x-auto max-w-full rounded-xl border border-[#E6DFD1]"
      >
        <table className="w-full text-[11px] text-left border-collapse bg-[#FFFDF8]">
          <thead className="bg-[#FAF7F0] text-[#17150F] font-semibold border-b border-[#E6DFD1]">
            <tr>
              {headers.map((h, i) => (
                <th key={i} className="px-3 py-2 font-semibold">
                  {renderInlineFormatting(h)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E6DFD1] text-[#17150F]">
            {dataRows.map((r, ri) => {
              const cells = parseCells(r);
              return (
                <tr key={ri} className="hover:bg-[#F5F1E8]/60 transition-colors">
                  {cells.map((c, ci) => (
                    <td key={ci} className="px-3 py-1.5 leading-snug">
                      {renderInlineFormatting(c)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );

    tableRows = [];
    inTable = false;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      inTable = true;
      tableRows.push(trimmed);
      continue;
    } else if (inTable) {
      flushTable();
    }

    if (trimmed.startsWith('### ')) {
      renderedElements.push(
        <h4 key={`h3-${i}`} className="text-xs font-semibold text-[#17150F] mt-2 mb-1 tracking-tight">
          {renderInlineFormatting(trimmed.replace('### ', ''))}
        </h4>
      );
      continue;
    }

    if (trimmed.startsWith('## ')) {
      renderedElements.push(
        <h3 key={`h2-${i}`} className="text-sm font-semibold text-[#17150F] mt-2.5 mb-1 tracking-tight">
          {renderInlineFormatting(trimmed.replace('## ', ''))}
        </h3>
      );
      continue;
    }

    if (trimmed.startsWith('> ')) {
      renderedElements.push(
        <div
          key={`quote-${i}`}
          className="my-2 p-2.5 rounded-xl bg-[#FFF4E8] border-l-[3px] border-[#E65C00] text-[11px] text-[#17150F] leading-relaxed"
        >
          {renderInlineFormatting(trimmed.replace('> ', ''))}
        </div>
      );
      continue;
    }

    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      renderedElements.push(
        <div
          key={`li-${i}`}
          className="flex items-start gap-1.5 text-xs text-[#17150F] my-0.5 leading-relaxed"
        >
          <span className="text-[#E65C00] font-bold mt-0.5">•</span>
          <span className="flex-1 break-words">{renderInlineFormatting(trimmed.substring(2))}</span>
        </div>
      );
      continue;
    }

    if (!trimmed) {
      renderedElements.push(<div key={`sp-${i}`} className="h-1.5" />);
      continue;
    }

    renderedElements.push(
      <p key={`p-${i}`} className="text-xs text-[#17150F] leading-relaxed break-words my-1">
        {renderInlineFormatting(line)}
      </p>
    );
  }

  if (inTable) {
    flushTable();
  }

  const hasCampaignContext =
    content.toLowerCase().includes('campaign') &&
    (content.includes('Created') || content.includes('Ready'));
  const hasBillingContext =
    content.toLowerCase().includes('billing') && content.includes('Overview');
  const hasAgentContext =
    content.toLowerCase().includes('agent') &&
    (content.includes('Created') || content.includes('Updated'));

  return (
    <div className="space-y-1 max-w-full overflow-hidden text-xs text-[#17150F]">
      {renderedElements}

      {(hasCampaignContext || hasBillingContext || hasAgentContext) && (
        <div className="flex flex-wrap items-center gap-1.5 pt-2 mt-1 border-t border-[#E6DFD1]">
          {hasCampaignContext && (
            <Link
              href="/dashboard/campaigns"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FFF4E8] hover:bg-[#FCD9B6]/50 border border-[#FCD9B6] text-[#C24D00] text-[11px] font-semibold transition-colors"
            >
              <Megaphone className="w-3 h-3" />
              <span>Go to Campaigns</span>
              <ArrowUpRight className="w-3 h-3" />
            </Link>
          )}
          {hasBillingContext && (
            <Link
              href="/dashboard/billing"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FFF4E8] hover:bg-[#FCD9B6]/50 border border-[#FCD9B6] text-[#C24D00] text-[11px] font-semibold transition-colors"
            >
              <CreditCard className="w-3 h-3" />
              <span>View Invoices &amp; Billing</span>
              <ArrowUpRight className="w-3 h-3" />
            </Link>
          )}
          {hasAgentContext && (
            <Link
              href="/dashboard/agents"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FFF4E8] hover:bg-[#FCD9B6]/50 border border-[#FCD9B6] text-[#C24D00] text-[11px] font-semibold transition-colors"
            >
              <Bot className="w-3 h-3" />
              <span>View All Agents</span>
              <ArrowUpRight className="w-3 h-3" />
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

function renderInlineFormatting(text: string): React.ReactNode {
  if (!text) return '';

  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIdx = 0;
  let match;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      parts.push(text.substring(lastIdx, match.index));
    }

    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={`b-${match.index}`} className="font-semibold text-[#17150F]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={`c-${match.index}`}
          className="px-1.5 py-0.5 rounded-md bg-[#F5F1E8] text-[#17150F] border border-[#E6DFD1] font-mono text-[10px]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }

    lastIdx = regex.lastIndex;
  }

  if (lastIdx < text.length) {
    parts.push(text.substring(lastIdx));
  }

  return parts.length > 0 ? parts : text;
}
