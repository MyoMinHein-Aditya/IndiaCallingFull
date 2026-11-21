import { NextResponse } from 'next/server';
import { maintenanceService } from '@/lib/services/maintenanceService';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const status = await maintenanceService.getStatus();
    return NextResponse.json(status);
  } catch (err: any) {
    return NextResponse.json(
      {
        enabled: false,
        message: "Our platform is temporarily undergoing scheduled maintenance.\nWe're working to restore services as quickly as possible.\nPlease check back shortly.",
        estimatedEndTime: null,
      },
      { status: 200 }
    );
  }
}
