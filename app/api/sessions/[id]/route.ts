import { NextResponse } from "next/server"
import { auth } from "@/auth"
import { RecordBusyError, removeRecord } from "@/lib/records"
import { isRecordId } from "@/lib/validate"

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const userId = (await auth())?.user?.id
  if (!userId) return NextResponse.json({}, { status: 401 })

  const { id } = await params
  if (!isRecordId(id)) return NextResponse.json({ ok: true })
  try {
    await removeRecord("sessions", userId, id)
  } catch (e) {
    if (e instanceof RecordBusyError) return NextResponse.json({ error: e.message }, { status: 409 })
    throw e
  }
  return NextResponse.json({ ok: true })
}
