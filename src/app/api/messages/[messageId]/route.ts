import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import Membership from "@/models/Membership";
import Message from "@/models/Message";
import { z } from "zod";

const UpdateSchema = z.object({
  body: z.string().min(1),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ messageId: string }> }
) {
  const { userId } = await requireUser();
  await connectToDatabase();
  const { messageId } = await params;
  const payload = UpdateSchema.parse(await request.json());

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

  if (message.userId !== userId) {
    return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  }

  message.body = payload.body;
  message.editedAt = new Date();
  await message.save();

  return NextResponse.json({
    message: {
      id: message._id.toString(),
      body: message.body,
      editedAt: message.editedAt,
    },
  });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ messageId: string }> }
) {
  const { userId } = await requireUser();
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

  if (message.userId !== userId && membership.role === "member") {
    return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  }

  await message.deleteOne();

  return NextResponse.json({ ok: true });
}
