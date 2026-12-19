import { NextResponse } from 'next/server';
import { z } from 'zod';
import { parseWorkloadDescription } from '@/lib/ai-parser';

const BodySchema = z.object({
  description: z.string().trim().min(5, 'Please describe your workload in at least a few words.').max(1000),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = BodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid description' },
        { status: 400 }
      );
    }

    const result = await parseWorkloadDescription(parsed.data.description);
    return NextResponse.json(result, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: 'Could not parse request body.' },
      { status: 400 }
    );
  }
}
