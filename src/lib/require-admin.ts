import type { DecodedIdToken } from "firebase-admin/auth";
import { adminAuth } from "@/lib/firebase-admin";

export async function requireAdmin(
  request: Request
): Promise<DecodedIdToken> {
  const authorization = request.headers.get("authorization");

  if (!authorization?.startsWith("Bearer ")) {
    throw new Error("UNAUTHORIZED");
  }

  const idToken = authorization.slice("Bearer ".length).trim();

  if (!idToken) {
    throw new Error("UNAUTHORIZED");
  }

  const decodedToken = await adminAuth.verifyIdToken(idToken);

  if (decodedToken.admin !== true) {
    throw new Error("FORBIDDEN");
  }

  return decodedToken;
}