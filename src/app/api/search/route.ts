import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import Membership from "@/models/Membership";
import Message from "@/models/Message";

export async function GET(request: Request) {
  const { userId } = await requireUser();
  const { searchParams } = new URL(request.url);
  const workspaceId = searchParams.get("workspaceId");
  const query = searchParams.get("query");

  if (!workspaceId || !query) {
    return NextResponse.json({ error: "Missing params" }, { status: 400 });
  }

  await connectToDatabase();
  const membership = await Membership.findOne({ workspaceId, userId });
  if (!membership) {
    return NextResponse.json({ error: "Not a member" }, { status: 403 });
  }

  const results = await Message.find(
    { workspaceId, $text: { $search: query } },
    { score: { $meta: "textScore" } }
  )
    .sort({ score: { $meta: "textScore" } })
    .limit(30);

  return NextResponse.json({
    results: results.map((message) => ({
      id: message._id.toString(),
      body: message.body,
      channelId: message.channelId?.toString(),
      createdAt: message.createdAt,
    })),
  });
}
