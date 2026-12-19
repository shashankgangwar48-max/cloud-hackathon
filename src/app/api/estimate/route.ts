import { NextResponse } from 'next/server';
import { estimateWorkload } from '@/lib/estimator';
import { WorkloadInputSchema } from '@/lib/types';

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
    return NextResponse.json(estimate, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: 'Malformed JSON body. Send a valid workload JSON object.' },
      { status: 400 }
    );
  }
}
