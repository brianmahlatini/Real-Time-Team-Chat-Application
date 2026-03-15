import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import Channel from "@/models/Channel";
import Membership from "@/models/Membership";
import { z } from "zod";

const ChannelSchema = z.object({
  name: z.string().min(2),
  description: z.string().optional(),
  isPrivate: z.boolean().optional(),
});

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { userId } = await requireUser();
  await connectToDatabase();
  const { workspaceId } = await params;

  const membership = await Membership.findOne({ workspaceId, userId });
  if (!membership) {
    return NextResponse.json({ error: "Not a member" }, { status: 403 });
  }

  const channels = await Channel.find({ workspaceId }).sort({ name: 1 });

  return NextResponse.json({
    channels: channels.map((channel) => ({
      id: channel._id.toString(),
      name: channel.name,
      description: channel.description || "",
      isPrivate: channel.isPrivate,
    })),
  });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { userId } = await requireUser();
  await connectToDatabase();
  const { workspaceId } = await params;
  const payload = ChannelSchema.parse(await request.json());

  const membership = await Membership.findOne({ workspaceId, userId });
  if (!membership) {
    return NextResponse.json({ error: "Not a member" }, { status: 403 });
  }

  const channel = await Channel.create({
    workspaceId,
    name: payload.name,
    description: payload.description,
    isPrivate: payload.isPrivate ?? false,
  });

  return NextResponse.json({
    channel: {
      id: channel._id.toString(),
      name: channel.name,
      description: channel.description || "",
      isPrivate: channel.isPrivate,
    },
  });
}
