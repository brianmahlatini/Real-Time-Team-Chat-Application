import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import Membership from "@/models/Membership";
import Message from "@/models/Message";
import { z } from "zod";

const ReactionSchema = z.object({
  emoji: z.string().min(1),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ messageId: string }> }
) {
  const { userId } = await requireUser();
  const payload = ReactionSchema.parse(await request.json());
  await connectToDatabase();
  const { messageId } = await params;

  const message = await Message.findById(messageId);
  if (!message) {
    return NextResponse.json({ error: "Message not found" }, { status: 404 });
  }

  const membership = await Membership.findOne({
    workspaceId: message.workspaceId,
    userId,
  });
  if (!membership) {
    return NextResponse.json({ error: "Not a member" }, { status: 403 });
  }

  const reactions = (message.reactions || []) as { emoji: string; userIds: string[] }[];
  const reaction = reactions.find((item: { emoji: string; userIds: string[] }) => item.emoji === payload.emoji);
  if (reaction) {
    const exists = reaction.userIds.includes(userId);
    reaction.userIds = exists
      ? reaction.userIds.filter((id) => id !== userId)
      : [...reaction.userIds, userId];
  } else {
    reactions.push({ emoji: payload.emoji, userIds: [userId] });
  }

  message.reactions = reactions;
  await message.save();

  return NextResponse.json({ reactions: message.reactions });
}
