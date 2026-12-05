import type { Metadata } from "next";

import NotFoundContent from "@/components/not-found/NotFoundContent";

export const metadata: Metadata = {
  title: "Page not found | DevStash",
};

// A missing page inside the signed-in app (such as a collection that does not exist). The app shell
// already has the logo and theme controls, so only the message shows.
export default function AppNotFound() {
  return <NotFoundContent />;
}
