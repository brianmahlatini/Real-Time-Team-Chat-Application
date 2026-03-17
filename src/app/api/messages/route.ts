import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { requireUser, getUserProfile } from "@/lib/auth";
import Membership from "@/models/Membership";
import Message from "@/models/Message";
import Thread from "@/models/Thread";
import Notification from "@/models/Notification";
import { z } from "zod";

const MessageSchema = z.object({
  workspaceId: z.string(),
  channelId: z.string(),
  body: z.string().min(1),
  displayName: z.string().optional(),
  attachments: z
    .array(
      z.object({
        url: z.string(),
        name: z.string(),
        type: z.string(),
        size: z.number(),
      })
    )
    .optional(),
  parentMessageId: z.string().optional(),
  threadId: z.string().optional(),
});

export async function GET(request: Request) {
  const { userId } = await requireUser();
  const { searchParams } = new URL(request.url);
  const workspaceId = searchParams.get("workspaceId");
  const channelId = searchParams.get("channelId");
  const threadId = searchParams.get("threadId");
  const cursor = searchParams.get("cursor");
  const limit = Math.min(Number(searchParams.get("limit") || 30), 50);

  if (!workspaceId || (!channelId && !threadId)) {
    return NextResponse.json({ error: "Missing params" }, { status: 400 });
  }

  await connectToDatabase();

  const membership = await Membership.findOne({ workspaceId, userId });
  if (!membership) {
    return NextResponse.json({ error: "Not a member" }, { status: 403 });
  }

  const query: Record<string, unknown> = { workspaceId };
  if (channelId) query.channelId = channelId;
  if (threadId) query.threadId = threadId;
  if (cursor) query.createdAt = { $lt: new Date(cursor) };

  const messages = await Message.find(query).sort({ createdAt: -1 }).limit(limit + 1);
  const hasMore = messages.length > limit;
  const items = hasMore ? messages.slice(0, limit) : messages;

  return NextResponse.json({
    messages: items.map((message) => ({
      id: message._id.toString(),
      body: message.body,
      userId: message.userId,
      displayName: message.displayName || "",
      attachments: message.attachments,
      reactions: message.reactions,
      createdAt: message.createdAt,
      editedAt: message.editedAt,
      parentMessageId: message.parentMessageId?.toString() || null,
      threadId: message.threadId?.toString() || null,
    })),
    nextCursor: hasMore ? items[items.length - 1].createdAt.toISOString() : null,
  });
}

export async function POST(request: Request) {
  const { userId } = await requireUser();
  const payload = MessageSchema.parse(await request.json());
  await connectToDatabase();

  const membership = await Membership.findOne({
    workspaceId: payload.workspaceId,
    userId,
  });
  if (!membership) {
    return NextResponse.json({ error: "Not a member" }, { status: 403 });
  }

  const message = await Message.create({
    workspaceId: payload.workspaceId,
    channelId: payload.channelId,
    threadId: payload.threadId,
    parentMessageId: payload.parentMessageId,
    userId,
    displayName: payload.displayName || "",
    body: payload.body,
    attachments: payload.attachments || [],
  });

  if (payload.parentMessageId && payload.threadId) {
    await Thread.findOneAndUpdate(
      { _id: payload.threadId },
      { $inc: { replyCount: 1 }, $set: { lastMessageAt: new Date() } },
      { upsert: true }
    );
  }

  const profile = await getUserProfile();
  const memberships = await Membership.find({ workspaceId: payload.workspaceId });
  const notifyIds = memberships
    .map((member) => member.userId)
    .filter((memberId) => memberId !== userId);

  if (notifyIds.length > 0) {
    await Notification.insertMany(
      notifyIds.map((notifyId) => ({
        userId: notifyId,
        workspaceId: payload.workspaceId,
        channelId: payload.channelId,
        messageId: message._id,
      }))
    );
  }

  return NextResponse.json({
    message: {
      id: message._id.toString(),
      body: message.body,
      userId: message.userId,
      displayName: message.displayName || profile?.fullName || "",
      attachments: message.attachments,
      reactions: message.reactions,
      createdAt: message.createdAt,
      editedAt: message.editedAt,
      profile,
    },
  });
}
