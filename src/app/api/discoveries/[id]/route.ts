import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const deleteDiscovery = db.prepare(`
  DELETE FROM discoveries WHERE id = ?
`);

/**
 * Undo a observation (FÖRKASTA). Removes the discovery row but leaves the
 * species and image file in place — species stays in the catalog and the
 * image becomes an orphan (ROADMAP: add a sweeper cron).
 */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const result = deleteDiscovery.run(id);
  if (result.changes === 0) {
    return NextResponse.json(
      { error: `No discovery with id ${id}` },
      { status: 404 },
    );
  }
  return NextResponse.json({ ok: true, deleted: id });
}
