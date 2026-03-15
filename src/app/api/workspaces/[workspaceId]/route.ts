import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import Workspace from "@/models/Workspace";
import Membership from "@/models/Membership";
import { z } from "zod";

const UpdateSchema = z.object({
  name: z.string().min(2).optional(),
  avatarUrl: z.string().url().optional(),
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

  const workspace = await Workspace.findById(workspaceId);
  if (!workspace) {
    return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  }

  return NextResponse.json({
    workspace: {
      id: workspace._id.toString(),
      name: workspace.name,
      slug: workspace.slug,
      avatarUrl: workspace.avatarUrl || "",
    },
  });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const { userId } = await requireUser();
  await connectToDatabase();
  const { workspaceId } = await params;
  const payload = UpdateSchema.parse(await request.json());

  const membership = await Membership.findOne({ workspaceId, userId });
  if (!membership || membership.role === "member") {
    return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  }

  const workspace = await Workspace.findByIdAndUpdate(
    workspaceId,
    { $set: payload },
    { new: true }
  );

  if (!workspace) {
    return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  }

  return NextResponse.json({
    workspace: {
      id: workspace._id.toString(),
      name: workspace.name,
      slug: workspace.slug,
      avatarUrl: workspace.avatarUrl || "",
    },
  });
}
