import { NextResponse } from "next/server"
import { auth } from "@/auth"
import { addRecord, listRecords } from "@/lib/records"
import { parsePracticeSession, readJsonObject } from "@/lib/validate"
import type { PracticeSession } from "@/lib/storage"

export async function GET() {
  const userId = (await auth())?.user?.id
  if (!userId) return NextResponse.json([], { status: 401 })

  return NextResponse.json(await listRecords<PracticeSession>("sessions", userId))
}

export async function POST(req: Request) {
  const userId = (await auth())?.user?.id
  if (!userId) return NextResponse.json({}, { status: 401 })

  const body = await readJsonObject(req)
  if (body instanceof Response) return body
  const fields = parsePracticeSession(body)
  if (fields instanceof Response) return fields

  const entry: PracticeSession = {
    ...fields,
    id:         crypto.randomUUID(),
    created_at: new Date().toISOString(),
  }
  return NextResponse.json(await addRecord("sessions", userId, entry))
}
