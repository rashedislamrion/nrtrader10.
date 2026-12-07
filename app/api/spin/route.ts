import { NextResponse } from "next/server";
import { getPublicSettings, resolveSpin } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const settings = await getPublicSettings();
    if (!settings.spinnerEnabled) {
      return NextResponse.json(
        { error: "Spinner is currently unavailable." },
        { status: 403 }
      );
    }

    const result = await resolveSpin();
    // Strictly return only public wheel resolution fields
    return NextResponse.json(
      {
        winner: result.winner,
        sliceNames: result.sliceNames,
        targetIndex: result.targetIndex,
        totalParticipants: result.totalParticipants,
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    if (error instanceof Error && error.message === "NO_PARTICIPANTS") {
      return NextResponse.json(
        { error: "স্পিন করার জন্য অন্তত ১টি নাম যোগ করুন।" },
        { status: 400 }
      );
    }
    console.error("POST /api/spin failed:", error);
    return NextResponse.json(
      { error: "স্পিন সম্পন্ন করা যায়নি, আবার চেষ্টা করুন।" },
      { status: 500 }
    );
  }
}
