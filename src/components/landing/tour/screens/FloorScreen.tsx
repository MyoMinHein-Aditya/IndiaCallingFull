import React from 'react';
import type { FloorId } from '../../content/floors';
import { AgentScreen } from './AgentScreen';
import { CallScreen } from './CallScreen';
import { CampaignScreen } from './CampaignScreen';
import { FollowUpScreen } from './FollowUpScreen';
import { LeadsScreen } from './LeadsScreen';
import { OversightScreen } from './OversightScreen';

const SCREENS: Record<FloorId, () => React.JSX.Element> = {
  leads: LeadsScreen,
  agents: AgentScreen,
  campaigns: CampaignScreen,
  calls: CallScreen,
  followUps: FollowUpScreen,
  oversight: OversightScreen,
};

export function FloorScreen({ id }: { id: FloorId }) {
  const Screen = SCREENS[id];
  return <Screen />;
}
