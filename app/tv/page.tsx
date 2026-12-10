import type { Metadata } from "next";
import { TvScreen } from "@/components/tv/TvScreen";

// TV mode. /tv/CODE is rewritten to this one static page (see next.config.ts); the client
// reads the code from the address bar, like room links do.
export const metadata: Metadata = {
  title: "TV mode · Ruckus",
  description: "Put Ruckus on a laptop or TV as one big shared screen while everyone plays on their phones.",
};

export default function TvPage() {
  return <TvScreen />;
}
