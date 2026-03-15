import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { requireUser, getUserProfile } from "@/lib/auth";
import Workspace from "@/models/Workspace";
import Membership from "@/models/Membership";
import Channel from "@/models/Channel";
import { nanoid } from "nanoid";

export async function POST() {
  const { userId } = await requireUser();
  await connectToDatabase();

  const existing = await Workspace.findOne({ ownerId: userId });
  if (existing) {
    return NextResponse.json({ workspaceId: existing._id.toString() });
  }

  const profile = await getUserProfile();
  const name = profile?.fullName ? `${profile.fullName}'s Workspace` : "My Workspace";
  const slug = `ws-${nanoid(6)}`;

  const workspace = await Workspace.create({ name, slug, ownerId: userId });
  await Membership.create({
    workspaceId: workspace._id,
    userId,
    role: "owner",
  });

  const general = await Channel.create({
    workspaceId: workspace._id,
    name: "general",
    description: "Company-wide announcements and work-based matters",
  });

  return NextResponse.json({
    workspaceId: workspace._id.toString(),
    channelId: general._id.toString(),
  });
}
