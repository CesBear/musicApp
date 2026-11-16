import { NextResponse } from "next/server"
import { auth } from "@/auth"
import { RecordBusyError, removeRecord, updateRecord } from "@/lib/records"
import { isRecordId, parseLessonPatch, readJsonObject } from "@/lib/validate"
import type { Lesson } from "@/lib/storage"

const busy = (e: unknown) => {
  if (e instanceof RecordBusyError) return NextResponse.json({ error: e.message }, { status: 409 })
  throw e
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const userId = (await auth())?.user?.id
  if (!userId) return NextResponse.json({}, { status: 401 })

  const { id } = await params
  const body = await readJsonObject(req)
  if (body instanceof Response) return body
  const patch = parseLessonPatch(body)
  if (patch instanceof Response) return patch
  if (!isRecordId(id)) return NextResponse.json({}, { status: 404 })

  try {
    const updated = await updateRecord<Lesson>("lessons", userId, id, patch)
    if (!updated) return NextResponse.json({}, { status: 404 })
    return NextResponse.json(updated)
  } catch (e) {
    return busy(e)
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const userId = (await auth())?.user?.id
  if (!userId) return NextResponse.json({}, { status: 401 })

  const { id } = await params
  if (!isRecordId(id)) return NextResponse.json({ ok: true })
  try {
    await removeRecord("lessons", userId, id)
  } catch (e) {
    return busy(e)
  }
  return NextResponse.json({ ok: true })
}
