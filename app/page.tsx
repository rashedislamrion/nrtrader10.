import LandingClient from "@/components/LandingClient";
import { getPublicSettings, getPublicWheelData } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [settings, wheelData] = await Promise.all([
    getPublicSettings(),
    getPublicWheelData(),
  ]);

  return (
    <LandingClient
      settings={settings}
      initialSlices={wheelData.sliceNames}
      initialTotalParticipants={wheelData.totalParticipants}
    />
  );
}
