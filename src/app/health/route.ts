import { NextResponse } from 'next/server';
import { HACKATHON_META } from '@/config/cloudwise.config';

export const dynamic = 'force-dynamic';

export async function GET() {
  const commit =
    process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ||
    process.env.COMMIT_SHA?.slice(0, 7) ||
    process.env.BUILD_COMMIT_SHA ||
    'dev';

  return NextResponse.json(
    {
      roll_no: process.env.ROLL_NO || HACKATHON_META.defaultRollNo,
      problem: HACKATHON_META.problemNumber,
      commit,
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
      },
    }
  );
}
