"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type SellerType = "personal" | "business";

async function sha256(file: File): Promise<string> {
  const bytes = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest)).map(value => value.toString(16).padStart(2, "0")).join("");
}

export default function SellerVerificationPage() {
  const [sellerType, setSellerType] = useState<SellerType>("personal");
  const [legalName, setLegalName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [facebookUrl, setFacebookUrl] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [registrationType, setRegistrationType] = useState("DTI");
  const [idFile, setIdFile] = useState<File | null>(null);
  const [businessFile, setBusinessFile] = useState<File | null>(null);
  const [readabilityConfirmed, setReadabilityConfirmed] = useState(false);
  const [status, setStatus] = useState("");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [hasVerification, setHasVerification] = useState(false);
  const [editReason, setEditReason] = useState("");
  const [editMessa¶»§q«^u±Õ”¥ôøñ½ÁÑ¥½¸Ù…±Õ”ô‰Q$ˆùQ$ğ½½ÁÑ¥½¸øñ½ÁÑ¥½¸Ù…±Õ”ô‰MˆùMğ½½ÁÑ¥½¸øñ½ÁÑ¥½¸Ù…±Õ”ô‰ˆùğ½½ÁÑ¥½¸øñ½ÁÑ¥½¸Ù…±Õ”ô‰=Q!Hˆù=Ñ¡•È…ÁÁ±¥…‰±”É•¥ÍÑÉ…Ñ¥½¸ğ½½ÁÑ¥½¸øğ½Í•±•Ğøğ½‘¥Øùô(€€€€€€€€€€€€€€€€€€ğ½‘¥Øø(€€€€€€€€€€€€€€€€ğ½Í•Ñ¥½¸ø((€€€€€€€€€€€€€€€€ñÍ•Ñ¥½¸±…ÍÍ9…µ”ô‰Ù•É¥™äµÍ•Ñ¥½¸Ù•É¥™äµ‘½Õµ•¹ÑÌˆø(€€€€€€€€€€€€€€€€€€ñ ÈøñÍÁ…¸ûŠZğ½ÍÁ…¸øI•ÅÕ¥É•½Õµ•¹ÑÌğ½ Èø(€€€€€€€€€€€€€€€€€€ñÀ±…ÍÍ9…µ”ô‰Ù•É¥™äµ¡•±ÀˆùUÁ±½…±•…È…¹É•…‘…‰±”™¥±•Ì¸•ÁÑ•™½Éµ…ÑÌè)A°A9°]	@°½ÈA¸5…á¥µÕ´€Ô5Á•È™¥±”¸ğ½Àø(€€€€€€€€€€€€€€€€€€ñ‘¥Ø±…ÍÍ9…µ”ô‰Ù•É¥™äµÕÁ±½…µÉ¥ˆø(€€€€€€€€€€€€€€€€€€€€ñ±…‰•°±…ÍÍ9…µ”ô‰Ù•É¥™äµÕÁ±½…ˆ¡Ñµ±½Èô‰½Ù•É¹µ•¹Ğµ¥ˆø(€€€€€€€€€€€€€€€€€€€€€€ñÍÁ…¸±…ÍÍ9…µ”ô‰Ù•É¥™äµÕÁ±½…µ¥½¸ˆûŠZŒğ½ÍÁ…¸øñÍÁ…¸±…ÍÍ9…µ”ô‰Ù•É¥™äµÕÁ±½…µ½ÁäˆøñÍÑÉ½¹œù½Ù•É¹µ•¹Ğ%€ñ•´ø¨ğ½•´øğ½ÍÑÉ½¹œøñÍµ…±°ùUÁ±½…„±•…ÈÁ¡½Ñ¼½ÈÍ…¸½˜„Ù…±¥½Ù•É¹µ•¹Ğ%¸ğ½Íµ…±°øñˆùí¥‘¥±”€ü¥‘¥±”¹¹…µ”€è€‰¡½½Í”™¥±”Ñ¼ÕÁ±½…‰ôğ½ˆøğ½ÍÁ…¸øñÍÁ…¸±…ÍÍ9…µ”ô‰Ù•É¥™äµÕÁ±½…µ…Ñ¥½¸ˆûŠD€™¹‰ÍÀíUÁ±½…¥±”ğ½ÍÁ…¸ø(€€€€€€€€€€€€€€€€€€€€€€ñ¥¹ÁÕĞ¥ô‰½Ù•É¹µ•¹Ğµ¥ˆÉ•ÅÕ¥É•ÑåÁ”ô‰™¥±”ˆ…•ÁĞôˆ¹©Áœ°¹©Á•œ°¹Á¹œ°¹İ•‰À°¹Á‘˜ˆ½¹¡…¹”õí”ôùÍ•Ñ%‘¥±”¡”¹Ñ…É•Ğ¹™¥±•Ìü¹lÁtñğ¹Õ±°¥ô€¼ø(€€€€€€€€€€€€€€€€€€€€ğ½±…‰•°ø(€€€€€€€€€€€€€€€€€€€íÍ•±±•ÉQåÁ”€ôôô€‰‰ÕÍ¥¹•ÍÌˆ€˜˜€ñ±…‰•°±…ÍÍ9…µ”ô‰Ù•É¥™äµÕÁ±½…ˆ¡Ñµ±½Èô‰‰ÕÍ¥¹•ÍÌµ‘½Õµ•¹Ğˆø(€€€€€€€€€€€€€€€€€€€€€€ñÍÁ…¸±…ÍÍ9…µ”ô‰Ù•É¥™äµÕÁ±½…µ¥½¸ˆûŠZğ½ÍÁ…¸øñÍÁ…¸±…ÍÍ9…µ”ô‰Ù•É¥™äµÕÁ±½…µ½ÁäˆøñÍÑÉ½¹œù	ÕÍ¥¹•ÍÌI•¥ÍÑÉ…Ñ¥½¸½Õµ•¹Ğ€ñ•´ø¨ğ½•´øğ½ÍÑÉ½¹œøñÍµ…±°ùI•ÅÕ¥É•™½È	ÕÍ¥¹•ÍÌ€¼A…”M•±±•ÉÎÚîÆ­y