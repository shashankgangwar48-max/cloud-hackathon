import { NextResponse } from 'next/server';
import {
  createScenario,
  DatabaseNotConfiguredError,
  isDatabaseConfigured,
  listScenarios,
} from '@/lib/db';
import { estimateWorkload } from '@/lib/estimator';
import { WorkloadInputSchema } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      {
        configured: false,
        scenarios: [],
        error:
          'Cloud database is not configured yet. Set DATABASE_URL (Neon Free or Supabase Postgres Free) in environment variables.',
      },
      { status: 503 }
    );
  }

  try {
    const scenarios = await listScenarios(50);
    return NextResponse.json({ configured: true, scenarios }, { status: 200 });
  } catch (err) {
    console.error('GET /api/scenarios failed:', err);
    return NextResponse.json(
      { error: 'Failed to load scenarios from database.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = WorkloadInputSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Invalid workload input',
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const estimate = estimateWorkload(parsed.data);
    const saved = await createScenario(parsed.data, estimate);

    return NextResponse.json(
      {
        id: saved.id,
        shareUrl: `/scenario/${saved.id}`,
        scenario: saved,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof DatabaseNotConfiguredError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    console.error('POST /api/scenarios failed:', err);
    return NextResponse.json(
      { error: 'Failed to save scenario to database.' },
      { status: 500 }
    );
  }
}
