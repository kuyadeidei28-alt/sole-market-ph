import type { Metadata } from "next";
import SharedStoreClient from "./shared-store-client";

export const metadata: Metadata = {
  title: "Private Seller Collection | SOLE MARKET PH",
  robots: { index: false, follow: false, noarchive: true }
};

export default async function SharedStorePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <SharedStoreClient token={token} />;
}
