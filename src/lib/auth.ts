import { auth, currentUser } from "@clerk/nextjs/server";

export async function requireUser() {
  const { userId, sessionId } = auth();
  if (!userId || !sessionId) {
    throw new Error("Unauthorized");
  }
  return { userId, sessionId };
}

export async function getUserProfile() {
  const user = await currentUser();
  if (!user) return null;
  return {
    id: user.id,
    fullName: user.fullName || user.username || "Teammate",
    email: user.primaryEmailAddress?.emailAddress || "",
    avatarUrl: user.imageUrl,
  };
}
