import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import {
  addParticipant,
  addParticipantsBulk,
  clearAllParticipants,
  deleteParticipant,
  getParticipantsPage,
} from "@/lib/store";

export const dynamic = "force-dynamic";

function parseBulkLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .flatMap((line) => {
      // Support CSV rows cleanly by taking the first non-empty cell or splitting commas if simple list
      const trimmed = line.trim();
      if (!trimmed) return [];
      if (trimmed.includes(",")) {
        return trimmed.split(",").map((c) => c.replace(/^["']|["']$/g, "").trim());
      }
      return [trimmed];
    })
    .filter(Boolean);
}

export async function GET(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const { searchParams } = new URL(request.url);
    const page = Number(searchParams.get("page") || "1");
    const pageSize = Number(searchParams.get("pageSize") || "50");
    const search = searchParams.get("search") || "";
    const data = await getParticipantsPage(page, pageSize, search);
    return NextResponse.json(data, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    console.error("GET /api/admin/participants failed:", error);
    return NextResponse.json(
      { error: "Failed to load participants" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = (await request.json().catch(() => ({}))) as {
      name?: string;
      names?: string[];
      bulkText?: string;
    };

    if (typeof body.bulkText === "string" || Array.isArray(body.names)) {
      const names = Array.isArray(body.names)
        ? body.names
        : parseBulkLines(body.bulkText || "");
      const summary = await addParticipantsBulk(names);
      return NextResponse.json(summary, { status: 201 });
    }

    const result = await addParticipant(String(body.name ?? ""));
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json(
      {
        participant: result.participant,
        added: 1,
        skipped: 0,
        totalParticipants: result.totalParticipants,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/admin/participants failed:", error);
    return NextResponse.json(
      { error: "Failed to add participant(s)" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const { searchParams } = new URL(request.url);
    const clearAll = searchParams.get("all") === "true";
    const id = searchParams.get("id");

    if (clearAll) {
      await clearAllParticipants();
      return NextResponse.json({ totalParticipants: 0 });
    }

    if (!id) {
      return NextResponse.json(
        { error: "Missing participant id" },
        { status: 400 }
      );
    }

    const totalParticipants = await deleteParticipant(id);
    return NextResponse.json({ totalParticipants });
  } catch (error) {
    console.error("DELETE /api/admin/participants failed:", error);
    return NextResponse.json(
      { error: "Failed to delete participant(s)" },
      { status: 500 }
    );
  }
}
