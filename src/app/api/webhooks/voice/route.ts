import { NextResponse } from 'next/server';
export { POST } from '../bolna/route';

export async function GET() {
  return NextResponse.json({ status: 'active', endpoint: 'voice_telephony_webhook' });
}
