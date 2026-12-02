'use client';

import React from 'react';
import { AgentStudioForm } from '@/components/agents/AgentStudioForm';
import { PageHeader } from '@/components/ui';

export default function CreateAgentPage() {
  return (
    <div className="min-h-screen bg-[#F5F1E8]">
      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
        <PageHeader
          breadcrumbs={[
            { label: 'Agents', href: '/dashboard/agents' },
            { label: 'New agent' },
          ]}
          title="Create an agent"
          subtitle="Work through each section at your own pace. Nothing is created until you save."
        />

        <AgentStudioForm />
      </div>
    </div>
  );
}
