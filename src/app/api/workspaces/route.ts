import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import Workspace from "@/models/Workspace";
import Membership from "@/models/Membership";
import { nanoid } from "nanoid";
import { z } from "zod";

const WorkspaceSchema = z.object({
  name: z.string().min(2),
});

export async function GET() {
  const { userId } = await requireUser();
  await connectToDatabase();

  const memberships = await Membership.find({ userId }).populate("workspaceId");
  const workspaces = memberships.map((membership) => {
    const workspace = membership.workspaceId as {
      _id: unknown;
      name: string;
      slug: string;
    };
    return {
      id: String(workspace._id),
      name: workspace.name,
      slug: workspace.slug,
      role: membership.role,
    };
  });

  return NextResponse.json({ workspaces });
}

export async function POST(request: Request) {
  const { userId } = await requireUser();
  const payload = WorkspaceSchema.parse(await request.json());
  await connectToDatabase();

  const workspace = await Workspace.create({
    name: payload.name,
    slug: `ws-${nanoid(6)}`,
    ownerId: userId,
  });

  await Membership.create({
    workspaceId: workspace._id,
    userId,
    role: "owner",
  });

  return NextResponse.json({
    workspace: {
      id: workspace._id.toString(),
      name: workspace.name,
      slug: workspace.slug,
    },
  });
}
