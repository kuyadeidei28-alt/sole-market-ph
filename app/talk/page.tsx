import { Suspense } from "react";
import TalkContent from "./talk-content";

export default function TalkPage() {
  return <Suspense fallback={<main style={{padding:24}}>Loading Talk...</main>}><TalkContent /></Suspense>;
}
