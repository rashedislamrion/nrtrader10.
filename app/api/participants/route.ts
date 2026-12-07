import { NextResponse } from "next/server";
import {
  addParticipant,
  getPublicSettings,
  getPublicWheelData,
} from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await getPublicWheelData();
    return NextResponse.json(data, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    console.error("GET /api/participants failed:", error);
    return NextResponse.json(
      { error: "Failed to load participants" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const settings = await getPublicSettings();
    if (!settings.spinnerEnabled || !settings.allowPublicEntry) {
      return NextResponse.json(
        { error: "বর্তমানে নাম যোগ করার সুবিধা বন্ধ রয়েছে।" },
        { status: 403 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as { name?: string };
    const result = await addParticipant(String(body.name ?? ""));
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    const wheel = await getPublicWheelData();
    return NextResponse.json(
      {
        participant: { id: result.participant.id, name: result.participant.name },
        sliceNames: wheel.sliceNames,
        totalParticipants: wheel.totalParticipants,
      },
      { status: 201, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("POST /api/participants failed:", error);
    return NextResponse.json(
      { error: "নাম যোগ করা যায়নি, আবার চেষ্টা করুন।" },
      { status: 500 }
    );
  }
}
