"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

// Keep the in-progress signup draft in memory while navigating to legal pages.
// This avoids storing passwords or other form data in browser storage.
const signupDraft = {
  email: "",
  password: "",
  confirmPassword: "",
  acceptedTerms: false,
  inviteCode: "",
};

export default function Login() {
  const router = useRouter();

  const [email, setEmail] = useState(signupDraft.email);
  const [password, setPassword] = useState(signupDraft.password);
  const [confirmPassword, setConfirmPassword] = useState(signupDraft.confirmPassword);
  const [acceptedTerms, setAcceptedTerms] = useState(signupDraft.acceptedTerms);
  const [inviteCode, setInviteCode] = useState(signupDraft.inviteCode);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [verificationPending, setVerificationPending] = useState(false);
  const [isCreateAccount, setIsCreateAccount] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [policyUrl, setPolicyUrl] = useState<"/terms-of-service" | "/privacy-policy" | null>(null);
  function changeAccountMode(createAccount: boolean) {
    setIsCreateAccount(createAccount);
    setMessage("");
    const params = new URLSearchParams(window.location.search);
    if (createAccount) params.set("mode", "signup");
    ¶»§q«^t€€€€€€€€€€€€€€€€ñÍÁ…¸±…ÍÍ9…µ”ô‰Í•±±•Èµ…ÕÑ µÁ½±¥äµ¥½¸ˆ…É¥„µ¡¥‘‘•¸ô‰ÑÉÕ”ˆûŠ^ğ½ÍÁ…¸ø(€€€€€€€€€€€€€€€€€€€€€€€€€€ñÍÁ…¸ùAÉ¥Ù…äA½±¥äğ½ÍÁ…¸ø(€€€€€€€€€€€€€€€€€€€€€€€€€€ñÍÁ…¸±…ÍÍ9…µ”ô‰Í•±±•Èµ…ÕÑ µÁ½±¥äµ…ÉÉ½Üˆ…É¥„µ¡¥‘‘•¸ô‰ÑÉÕ”ˆûŠèğ½ÍÁ…¸ø(€€€€€€€€€€€€€€€€€€€€€€€€ğ½‰ÕÑÑ½¸ø(€€€€€€€€€€€€€€€€€€€€€€ğ½‘¥Øø(€€€€€€€€€€€€€€€€€€€€€€ñÀ±…ÍÍ9…µ”ô‰Í•±±•Èµ…ÕÑ µ•µ…¥°µ¹½Ñ”ˆù™Ñ•ÈÉ•¥ÍÑÉ…Ñ¥½¸°¡•¬å½ÕÈ¥¹‰½à€¡…¹ÍÁ…´™½±‘•È¤…¹Ù•É¥™äå½ÕÈ•µ…¥°Ñ¼…Ñ¥Ù…Ñ”å½ÕÈÍ•±±•È…½Õ¹Ğ¸ğ½Àø(€€€€€€€€€€€€€€€€€€€€ğ¼ø(€€€€€€€€€€€€€€€€€€¥ô((€€€€€€€€€€€€€€€€€€ñ‰ÕÑÑ½¸ÑåÁ”ô‰ÍÕ‰µ¥Ğˆ±…ÍÍ9…µ”ô‰Í•±±•Èµ…ÕÑ µÁÉ¥µ…Éäˆ‘¥Í…‰±•õí‰ÕÍåôø(€€€€€€€€€€€€€€€€€€€í‰ÕÍä€ü€‰A±•…Í”İ…¥Ğ¸¸¸ˆ€è¥ÍÉ•…Ñ•½Õ¹Ğ€ü€‰É•…Ñ”½Õ¹Ğˆ€è€‰1½œ%¸‰ô(€€€€€€€€€€€€€€€€€€€€ñÍÁ…¸…É¥„µ¡¥‘‘•¸ô‰ÑÉÕ”ˆûŠHğ½ÍÁ…¸ø(€€€€€€€€€€€€€€€€€€ğ½‰ÕÑÑ½¸ø(€€€€€€€€€€€€€€€€ğ½™½É´ø(€€€€€€€€€€€€€€€€ñÀ±…ÍÍ9…µ”ô‰Í•±±•Èµ…ÕÑ µÍİ¥Ñ ˆø(€€€€€€€€€€€€€€€€€í¥ÍÉ•…Ñ•½Õ¹Ğ€ü€‰±É•…‘ä¡…Ù”…¸…½Õ¹Ğüˆ€è€‰9•ÜÑ¼M½±”5…É­•ĞA ü‰ô(€€€€€€€€€€€€€€€€€€ñ‰ÕÑÑ½¸ÑåÁ”ô‰‰ÕÑÑ½¸ˆ½¹±¥¬õì ¤€ôø¡…¹•½Õ¹Ñ5½‘” …¥ÍÉ•…Ñ•½Õ¹Ğ¥ôø(€€€€€€€€€€€€€€€€€€€í¥ÍÉ•…Ñ•½Õ¹Ğ€ü€‰1½œ%¸ˆ€è€‰É•…Ñ”…¸½Õ¹Ğ‰ô(€€€€€€€€€€€€€€€€€€ğ½‰ÕÑÑ½¸ø(€€€€€€€€€€€€€€€€ğ½Àø(€€€€€€€€€€€€€€ğ¼ø(€€€€€€€€€€€€¥ô((€€€€€€€€€€€íµ•ÍÍ…”€˜˜€ñÀ±…ÍÍ9…µ”ô‰¹½Ñ¥”Í•±±•Èµ…ÕÑ µµ•ÍÍ…”ˆÉ½±”ô‰ÍÑ…ÑÕÌˆùíµ•ÍÍ…•ôğ½Àùô(€€€€€€€€€€ğ½‘¥Øø(€€€€€€€€ğ½Í•Ñ¥½¸ø(€€€€€€ğ½µ…¥¸ø((€€€€€íÁ½±¥åUÉ°€˜˜€ (€€€€€€€€ñ‘¥ØÉ½±”ô‰‘¥…±½œˆ…É¥„µµ½‘…°ô‰ÑÉÕ”ˆ…É¥„µ±…‰•°õíÁ½±¥åUÉ°€ôôô€ˆ½Ñ•ÉµÌµ½˜µÍ•ÉÙ¥”ˆ€ü€‰Q•ÉµÌ½˜M•ÉÙ¥”ˆ€è€‰AÉ¥Ù…äA½±¦ÚîÆ­y