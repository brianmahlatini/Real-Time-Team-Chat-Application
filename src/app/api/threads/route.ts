import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import Membership from "@/models/Membership";
import Thread from "@/models/Thread";
import { z } from "zod";

const ThreadSchema = z.object({
  workspaceId: z.string(),
  channelId: z.string(),
  parentMessageId: z.string(),
});

export async function GET(request: Request) {
  const { userId } = await requireUser();
  const { searchParams } = new URL(request.url);
  const parentMessageId = searchParams.get("parentMessageId");
  const workspaceId = searchParams.get("workspaceId");
  if (!parentMessageId || !workspaceId) {
    return NextResponse.json({ error: "Missing params" }, { status: 400 });
  }

  await connectToDatabase();
  const membership = await Membership.findOne({ workspaceId, userId });
  if (!membership) {
    return NextResponse.json({ error: "Not a member" }, { status: 403 });
  }

  const thread = await Thread.findOne({ parentMessageId });
  if (!thread) return NextResponse.json({ thread: null });

  return NextResponse.json({
    thread: {
      id: thread._id.toString(),
      replyCount: thread.replyCount,
      lastMessageAt: thread.lastMessageAt,
    },
  });
}

export async function POST(request: Request) {
  const { userId } = await requireUser();
  const payload = ThreadSchema.parse(await request.json());
  await connectToDatabase();

  const membership = await Membership.findOne({
    workspaceId: payload.workspaceId,
    userId,
  });
  if (!membership) {
    return NextResponse.json({ error: "Not a member" }, { status: 403 });
  }

  const thread = await Thread.findOneAndUpdate(
    { parentMessageId: payload.parentMessageId },
    {
      $setOnInsert: {
        workspaceId: payload.workspaceId,
        channelId: payload.channelId,
        parentMessageId: payload.parentMessageId,
      },
    },
    { upsert: true, new: true }
  );

  return NextResponse.json({
    thread: {
      id: thread._id.toString(),
      replyCount: thread.replyCount,
      lastMessageAt: thread.lastMessageAt,
    },
  });
}
