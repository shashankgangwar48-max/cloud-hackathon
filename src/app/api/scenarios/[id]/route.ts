import { NextResponse } from 'next/server';
import {
  DatabaseNotConfiguredError,
  deleteScenarioById,
  getScenarioById,
} from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!id || id.length > 64) {
    return NextResponse.json({ error: 'Invalid scenario ID.' }, { status: 400 });
  }

  try {
    const scenario = await getScenarioById(id);
    if (!scenario) {
      return NextResponse.json({ error: `Scenario "${id}" not found.` }, { status: 404 });
    }
    return NextResponse.json({ scenario }, { status: 200 });
  } catch (err) {
    if (err instanceof DatabaseNotConfiguredError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    console.error(`GET /api/scenarios/${id} failed:`, err);
    return NextResponse.json(
      { error: 'Failed to retrieve scenario from database.' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!id || id.length > 64) {
    return NextResponse.json({ error: 'Invalid scenario ID.' }, { status: 400 });
  }

  try {
    const deleted = await deleteScenarioById(id);
    if (!deleted) {
      return NextResponse.json({ error: `Scenario "${id}" not found.` }, { status: 404 });
    }
    return NextResponse.json({ deleted: true, id }, { status: 200 });
  } catch (err) {
    if (err instanceof DatabaseNotConfiguredError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    console.error(`DELETE /api/scenarios/${id} failed:`, err);
    return NextResponse.json(
      { error: 'Failed to delete scenario from database.' },
      { status: 500 }
    );
  }
}
