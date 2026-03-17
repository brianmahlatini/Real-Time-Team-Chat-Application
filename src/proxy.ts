import { clerkMiddleware } from "@clerk/nextjs/server";

export default clerkMiddleware((auth, req) => {
  if (process.env.NODE_ENV !== "production") {
    return;
  }
  const pathname = req.nextUrl.pathname;
  const isPublic =
    pathname.startsWith("/sign-in") ||
    pathname.startsWith("/sign-up") ||
    pathname.startsWith("/api/health");

  const isApi = pathname.startsWith("/api");

  // Only protect API routes here. The UI handles auth state client-side.
  if (isApi && !isPublic) auth.protect();
});

export const config = {
  matcher: ["/((?!_next|.*\\..*).*)", "/api/(.*)"],
};
