import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import Notification from "@/models/Notification";

export async function GET() {
  const { userId } = await requireUser();
  await connectToDatabase();

  const notifications = await Notification.find({ userId })
    .sort({ createdAt: -1 })
    .limit(50);

  return NextResponse.json({
    notifications: notifications.map((note) => ({
      id: note._id.toString(),
      workspaceId: note.workspaceId?.toString(),
      channelId: note.channelId?.toString(),
      messageId: note.messageId?.toString(),
      readAt: note.readAt,
      createdAt: note.createdAt,
    })),
  });
}
