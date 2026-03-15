import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { nanoid } from "nanoid";
import path from "path";
import { writeFile, mkdir } from "fs/promises";

const MAX_SIZE = 10 * 1024 * 1024;

export async function POST(request: Request) {
  await requireUser();
  const form = await request.formData();
  const file = form.get("file");

  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: "Missing file" }, { status: 400 });
  }

  if (file.size > MAX_SIZE) {
    return NextResponse.json({ error: "File too large" }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const filename = `${nanoid(10)}-${file.name.replace(/\s+/g, "-")}`;
  const uploadDir = path.join(process.cwd(), "public", "uploads");
  await mkdir(uploadDir, { recursive: true });
  await writeFile(path.join(uploadDir, filename), buffer);

  return NextResponse.json({
    url: `/uploads/${filename}`,
    name: file.name,
    type: file.type,
    size: file.size,
  });
}
