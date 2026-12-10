import { CALLING_WINDOW, INDIAN_LANGUAGE_COUNT } from './siteFacts';

/**
 * The building has one floor per stage of a lead's journey, ground floor first.
 * `hour` is the time of day the 3D scene is lit for while that floor is in view.
 */
export type FloorId = 'leads' | 'agents' | 'campaigns' | 'calls' | 'followUps' | 'oversight';

export interface Floor {
  id: FloorId;
  name: string;
  headline: string;
  points: readonly string[];
  hour: number;
}

export const FLOORS: readonly Floor[] = [
  {
    id: 'leads',
    name: 'Leads',
    headline: 'Bring in your list',
    points: ['Import a CSV or Excel file', 'Add a lead one at a time', 'Lead scoring you can configure'],
    hour: CALLING_WINDOW.startHour,
  },
  {
    id: 'agents',
    name: 'Agents',
    headline: 'Brief your agent',
    points: [
      `${INDIAN_LANGUAGE_COUNT} Indian languages`,
      'Pick a voice and add your knowledge base',
      'Transfers the caller to a person when needed',
    ],
    hour: 11,
  },
  {
    id: 'campaigns',
    name: 'Campaigns',
    headline: 'Call the list in order',
    points: [
      'A queue dials one lead at a time',
      `Dials only from ${CALLING_WINDOW.label}`,
      'Skips suppressed, do-not-call and revoked-consent numbers',
    ],
    hour: 13,
  },
  {
    id: 'calls',
    name: 'Calls',
    headline: 'Read and hear what was said',
    points: ['Call history for every attempt', 'Transcripts', 'Recordings when the voice engine returns one'],
    hour: 15,
  },
  {
    id: 'followUps',
    name: 'Follow-ups',
    headline: 'Keep the promise you made',
    points: ['Appointments booked from calls', 'Callbacks scheduled for later', 'Lead analysis after each call'],
    hour: 18,
  },
  {
    id: 'oversight',
    name: 'Oversight',
    headline: 'Run the whole building',
    points: ['Reports across campaigns', 'Team members and roles', 'Per-minute billing in INR with GST invoices'],
    hour: CALLING_WINDOW.endHour,
  },
];
