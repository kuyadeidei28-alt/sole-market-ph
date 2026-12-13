
"use client";

import { useEffect, useState, type CSSProperties, type FormEvent } from "react";
import { supabase } from "@/lib/supabase";

const QR_IMAGES = [
  { name: "GCash", file: "1000057693.jpg" },
  { name: "BPI", file: "1000057695.png" },
];

const QR_BUCKET = "subsciption-qr.";
const BUCKET = "subscription-receipts";
type PaymentMethod = "GCash" | "BPI";
type MembershipTier = "monthly" | "silver" | "gold";
type PaymentHistoryRecord = { id: string; amount: number; membership_tier: string | null; payment_method: string | null; reference_number: string | null; status: string; proof_url: string | null; rejection_reason: string | null; created_at: string; reviewed_at: string | null; };
type SubscriptionHistoryRecord = { id: string; status: string; membership_tier: string | null; started_at: string | null; expires_at: string | null; created_at: string; };
function getErrorMessage(error: unknown, fallback: string): string { return error instanceof Error ? error.message : fallback; }

export default function SubscriptionPage() {
  const [loading, setLoading] = useState(true);
  const [enabled, setEnabled] = useState(false);
  const [prices, setPrices] = useState<Record<MembershipTier, number>>({ monthly: 99, silver: 295, gold: 590 });
  const [selectedTier, setSelectedTier] = useState<MembershipTier>("monthly");
  const price = prices[selectedTier];
  const [userId, setUserId] = useState("");
  const [reference, setReference] = useState("");
  const [paymentMethod, setPaym¶»§q«^uµ…É¥¸è€ˆÄÙÁà€À€İÁàˆô°(€¥¹ÁÕĞèì(€€€İ¥‘Ñ è€ˆÄÀÀ”ˆ°(€€€‰½áM¥é¥¹œè€‰‰½É‘•Èµ‰½àˆ°(€€€‰½É‘•Èè€ˆÅÁàÍ½±¥€‰Õ”Äˆ°(€€€‰½É‘•ÉI…‘¥ÕÌè€ä°(€€€Á…‘‘¥¹œè€ÄÈ°(€€€‰…­É½Õ¹è€‰İ¡¥Ñ”ˆ°(€ô°(€‰ÕÑÑ½¸èì(€€€µ…É¥¹Q½Àè€Äà°(€€€İ¥‘Ñ è€ˆÄÀÀ”ˆ°(€€€‰½É‘•Èè€À°(€€€‰½É‘•ÉI…‘¥ÕÌè€ä°(€€€Á…‘‘¥¹œè€ÄĞ°(€€€‰…­É½Õ¹è€ˆŒÄÜØå”Àˆ°(€€€½±½Èè€‰İ¡¥Ñ”ˆ°(€€€™½¹Ñ]•¥¡Ğè€àÀÀ°(€€€ÕÉÍ½Èè€‰Á½¥¹Ñ•Èˆ°(€ô°(€¡¥ÍÑ½Éå%Ñ•´èì(€€€‰½É‘•ÉQ½Àè€ˆÅÁàÍ½±¥€”É”á˜Àˆ°(€€€Á…‘‘¥¹œè€ˆÄÑÁà€Àˆ°(€€€½Ù•É™±½İ]É…Àè€‰…¹åİ¡•É”ˆ°(€ô°(€™½½Ñ•Èèì(€€€Ñ•áÑ±¥¸è€‰•¹Ñ•Èˆ°(€€€½±½Èè€ˆŒäÑ„Íˆàˆ°(€€€™½¹ÑM¥é”è€ÄÌ°(€€€µ…É¥¹Q½Àè€ÌÀ°(€ô°)ôì(