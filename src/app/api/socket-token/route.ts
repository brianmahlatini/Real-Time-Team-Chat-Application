import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { signSocketToken } from "@/lib/socketAuth";

export async function GET() {
  const { userId, sessionId } = await requireUser();
  const token = signSocketToken(userId, sessionId);
  return NextResponse.json({ token });
}
