import { NextResponse } from "next/server";
import {
  createSessionToken,
  getSessionCookieConfig,
  isAdminAuthenticated,
  verifyAdminPassword,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const authenticated = await isAdminAuthenticated();
  return NextResponse.json(
    { authenticated },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      password?: string;
    };
    const password = String(body.password ?? "");

    if (!verifyAdminPassword(password)) {
      return NextResponse.json(
        { error: "Invalid password. Please try again." },
        { status: 401 }
      );
    }

    const token = createSessionToken();
    const response = NextResponse.json({ authenticated: true });
    response.cookies.set(getSessionCookieConfig(token));
    return response;
  } catch (error) {
    console.error("POST /api/admin/login failed:", error);
    return NextResponse.json(
      { error: "Login failed." },
      { status: 500 }
    );
  }
}
