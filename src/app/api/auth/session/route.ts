/**
 * What this file does: Exposes HTTP session read, create, and delete operations.
 * What calls it: src/hooks/useSession.ts from the client.
 * What it calls: src/services/authService.ts, src/lib/auth/session.ts, and src/lib/validation/authSchemas.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * pushing cookie concerns into the service layer instead of keeping them at the HTTP edge.
 */

import { NextRequest } from "next/server";

import { authService } from "@/services/authService";
import { SESSION_COOKIE_NAME, getRequestSessionUser } from "@/lib/auth/session";
import { handleRoute, jsonOk } from "@/lib/http/handle-route";
import { signInSchema } from "@/lib/validation/authSchemas";

export async function GET(request: NextRequest) {
  return handleRoute(async () => {
    const sessionUser = await getRequestSessionUser(request);
    return jsonOk({ user: sessionUser });
  });
}

export async function POST(request: NextRequest) {
  return handleRoute(async () => {
    const body = signInSchema.parse(await request.json());
    const session = await authService.signIn(body.email);
    const response = jsonOk({ user: session.user }, 201);

    // ⚠️ SENIOR NOTE: Only the raw browser cookie gets the unhashed token; persistence is handled by the auth service as a hash.
    response.cookies.set({
      name: SESSION_COOKIE_NAME,
      value: session.token,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      expires: session.expiresAt,
      path: "/"
    });

    return response;
  });
}

export async function DELETE(request: NextRequest) {
  return handleRoute(async () => {
    const rawToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    await authService.signOut(rawToken);
    const response = jsonOk({ success: true });

    response.cookies.set({
      name: SESSION_COOKIE_NAME,
      value: "",
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      expires: new Date(0),
      path: "/"
    });

    return response;
  });
}
