import { auth, currentUser } from "@clerk/nextjs/server";

export async function requireUser() {
  const { userId, sessionId } = auth();
  if (!userId || !sessionId) {
    if (process.env.NODE_ENV !== "production") {
      return { userId: "dev-guest", sessionId: "dev" };
    }
    throw new Error("Unauthorized");
  }
  return { userId, sessionId };
}

export async function getUserProfile() {
  const user = await currentUser();
  if (!user) {
    if (process.env.NODE_ENV !== "production") {
      return {
        id: "dev-guest",
        fullName: "Dev Guest",
        email: "",
        avatarUrl: "",
      };
    }
    return null;
  }
  return {
    id: user.id,
    fullName: user.fullName || user.username || "Teammate",
    email: user.primaryEmailAddress?.emailAddress || "",
    avatarUrl: user.imageUrl,
  };
}
