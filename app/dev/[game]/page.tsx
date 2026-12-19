import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CATALOG_BY_ID } from "@/games/catalog";
import { Simulator } from "@/components/dev/Simulator";
import type { Settings } from "@/shared/settings";

export const metadata: Metadata = { title: "Simulator · Ruckus", robots: { index: false } };

// Dev-only tool: hidden in production builds.
export default function SimPage({ params, searchParams }: PageProps<"/dev/[game]">) {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <Suspense fallback={null}>
      <SimFromParams params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function SimFromParams({ params, searchParams }: Pick<PageProps<"/dev/[game]">, "params" | "searchParams">) {
  const { game } = await params;
  const sp = await searchParams;
  const meta = CATALOG_BY_ID[game];
  if (!meta) notFound();
  const requested = Number(Array.isArray(sp.n) ? sp.n[0] : sp.n);
  const n = Number.isFinite(requested)
    ? Math.min(meta.maxPlayers, Math.max(meta.minPlayers, Math.round(requested)))
    : Math.min(meta.maxPlayers, Math.max(meta.minPlayers, 3));
  // ?settings={"pack":"northeast"} starts the game with those host settings (as JSON).
  let settings: Settings | undefined;
  try {
    const raw = Array.isArray(sp.settings) ? sp.settings[0] : sp.settings;
    if (raw) settings = JSON.parse(raw) as Settings;
  } catch {
    settings = undefined;
  }
  return <Simulator gameId={game} initialPlayers={n} settings={settings} />;
}
