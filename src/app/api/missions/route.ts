import { NextResponse } from 'next/server';
import { MISSIONS, toPublicMission } from '@/lib/missions/missions';

export const runtime = 'nodejs';

export async function GET() {
  return NextResponse.json(MISSIONS.map(toPublicMission));
}
