'use client';

import React from 'react';
import { Bot } from 'lucide-react';
import { AgentStudioForm } from '@/components/agents/AgentStudioForm';
import { PageHeader, Badge } from '@/components/ui';

export default function CreateAgentPage() {
  return (
    <div className="min-h-screen bg-[#F4F4F5]">
      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
        <PageHeader
          breadcrumbs={[
            { label: 'AI Agents', href: '/dashboard/agents' },
            { label: 'Create Agent' },
          ]}
          title="Agent Builder — Create AI Voice Agent"
          subtitle="Configure identity, approved ElevenLabs voice, master prompt, greetings, knowledge grounding, calling windows, and extraction schemas."
          badge={
            <Badge variant="orange" icon={<Bot className="w-3 h-3" />}>
              New Agent
            </Badge>
          }
        />

        <AgentStudioForm />
      </div>
    </div>
  );
}
