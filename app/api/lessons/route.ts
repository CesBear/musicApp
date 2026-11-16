import { NextResponse } from "next/server"
import { auth } from "@/auth"
import { addRecord, listRecords } from "@/lib/records"
import { parseNewLesson, readJsonObject } from "@/lib/validate"
import type { Lesson } from "@/lib/storage"

export async function GET() {
  const userId = (await auth())?.user?.id
  if (!userId) return NextResponse.json([], { status: 401 })

  return NextResponse.json(await listRecords<Lesson>("lessons", userId))
}

export async function POST(req: Request) {
  const userId = (await auth())?.user?.id
  if (!userId) return NextResponse.json({}, { status: 401 })

  const body = await readJsonObject(req)
  if (body instanceof Response) return body
  const fields = parseNewLesson(body)
  if (fields instanceof Response) return fields

  const now = new Date().toISOString()
  const entry: Lesson = {
    ...fields,
    id:         crypto.randomUUID(),
    created_at: now,
    updated_at: now,
  }
  return NextResponse.json(await addRecord("lessons", userId, entry))
}
