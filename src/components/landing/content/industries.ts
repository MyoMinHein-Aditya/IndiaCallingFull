/** The industries shown on the street, in order. Sample activity labels are illustrative. */
export type IndustryId = 'realEstate' | 'education' | 'healthcare' | 'finance' | 'retail';

export interface Industry {
  id: IndustryId;
  name: string;
  summary: string;
  points: readonly string[];
  activity: readonly string[];
}

export const INDUSTRIES: readonly Industry[] = [
  {
    id: 'realEstate',
    name: 'Real estate',
    summary: 'Calls your enquiry list, qualifies interest and books site visits for your team.',
    points: ['Asks budget and area', 'Follows up on new enquiries', 'Books site visits'],
    activity: ['Budget noted', 'Visit booked'],
  },
  {
    id: 'education',
    name: 'Education',
    summary: 'Follows up with families in their language, answers admission questions and books counselling.',
    points: ['Answers course questions', 'Follows up on enquiries', 'Books counselling visits'],
    activity: ['Admissions follow-up', 'Counselling booked'],
  },
  {
    id: 'healthcare',
    name: 'Healthcare',
    summary: 'Calls to confirm appointments, answers common questions and hands over to your staff when needed.',
    points: ['Confirms appointments', 'Answers common questions', 'Hands over to a person'],
    activity: ['Slot confirmed', 'Handed to staff'],
  },
  {
    id: 'finance',
    name: 'Financial services',
    summary: 'Skips numbers that have opted out, calls inside the calling window and passes interested people on.',
    points: ['Honours do-not-call', 'Qualifies interest', 'Hands leads to your team'],
    activity: ['Interest noted', 'Callback booked'],
  },
  {
    id: 'retail',
    name: 'Retail',
    summary: 'Follows up on enquiries, answers product questions and keeps the outcome of each call.',
    points: ['Answers product questions', 'Follows up on enquiries', 'Keeps each outcome'],
    activity: ['Offer shared', 'Follow-up set'],
  },
];
