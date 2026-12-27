import { Suspense } from "react";
import MessagesContent from "./messages-content";

export default function MessagesPage() {
  return <Suspense fallback={<main style={{padding:24}}>Loading messages...</main>}><MessagesContent /></Suspense>;
}
