import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { clearSpinHistory, getSpinHistory } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const history = await getSpinHistory(50);
    return NextResponse.json(
      { history },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("GET /api/admin/history failed:", error);
    return NextResponse.json(
      { error: "Failed to fetch spin history" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    await clearSpinHistory();
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/admin/history failed:", error);
    return NextResponse.json(
      { error: "Failed to clear spin history" },
      { status: 500 }
    );
  }
}
