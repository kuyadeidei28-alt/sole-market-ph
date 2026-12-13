"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Assignment = {
  user_id: string;
  role: "owner" | "moderator" | "support";
  status: "active" | "suspended";
  assigned_by: string | null;
  created_at: string;
  updated_at: string;
};
type Permission = { role: string; permission: string; description: string };

const roleMeta = {
  owner: { title: "Owner", subtitle: "Full control of the SOLE MARKET PH admin workspace." },
  moderator: { title: "Moderator", subtitle: "Marketplace moderation and seller verification." },
  support: { title: "Support", subtitle: "Customer support and account deletion requests." },
};

export default function AdminRolesPage() {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (quiet = false) => {
    if (!supabase) { setError("Supabase is unavailable."); setLoading(false); return; }
    if (quiet) setRefreshing(true);
    else setLoading(true);
    setError("");
    const [a, p] = await Promise.all([
      supabase.rpc("admin_list_role_assignments"),
      supabase.rpc("admin_list_role_permissions"),
    ]);
    if (a.error || p.error) {
      setError("Unable to load role permissions. Confirm the database migrat¶»§q«^uí½±½ÈèŒÅÑ•áô¹•ÉÉ½ÉíÁ…‘‘¥¹œèÄÍÁà€ÄÕÁàí‰½É‘•ÈµÉ…‘¥ÕÌèÄÁÁàí‰…­É½Õ¹è™™˜Å˜Èí½±½ÈèŒå˜ÄÈÌåô¹Á…¹•°°¹É½±”µ…É°¹¹•áÑí‰…­É½Õ¹éİ¡¥Ñ”í‰½É‘•ÈèÅÁàÍ½±¥€”É”á˜Àí‰½É‘•ÈµÉ…‘¥ÕÌèÄÕÁàíÁ…‘‘¥¹œèÄáÁàíµ…É¥¸µ‰½ÑÑ½´èÄÙÁáô¹Á…¹•°µ¡•…‘¥¹í‘¥ÍÁ±…äé™±•àí©ÕÍÑ¥™äµ½¹Ñ•¹ĞéÍÁ…”µ‰•Ñİ••¸í…±¥¸µ¥Ñ•µÌé•¹Ñ•Èí…ÀèÄÉÁàí™±•àµİÉ…ÀéİÉ…Áô¹Á…¹•° È°¹É½±”µ…É È°¹¹•áĞ Éí™½¹ĞµÍ¥é”èÄİÁàíµ…É¥¸èÀ€À€ÙÁàí™½¹Ğµİ•¥¡ĞèàÔÁô¹Á…¹•°µ¡•…‘¥¹œÀ°¹É½±”µ…ÉùÁí™½¹ĞµÍ¥é”èÄÉÁàí½±½ÈèŒØĞÜĞáˆíµ…É¥¸èÀí±¥¹”µ¡•¥¡ĞèÄ¸Õô¹½Õ¹Ñí‰…­É½Õ¹è˜Å˜Õ˜äí‰½É‘•ÈµÉ…‘¥ÕÌèÈÁÁàíÁ…‘‘¥¹œèÙÁà€ÄÁÁàí½±½ÈèŒĞÜÔÔØäí™½¹ĞµÍ¥é”èÄÅÁàí™½¹Ğµİ•¥¡ĞèàÀÁô¹…ÍÍ¥¹µ•¹Ğµ±¥ÍÑí‘¥ÍÁ±…äéÉ¥íµ…É¥¸µÑ½ÀèÄÑÁáô¹…ÍÍ¥¹µ•¹Ñí‘¥ÍÁ±…äé™±•àí…±¥¸µ¥Ñ•µÌé•¹Ñ•Èí…ÀèÄÉÁàíÁ…‘‘¥¹œèÄÍÁà€Àí‰½É‘•ÈµÑ½ÀèÅÁàÍ½±¥€•‘˜Å˜Øíµ¥¸µİ¥‘Ñ èÁô¹…Ù…Ñ…È°¹É½±”µµ…É­íİ¥‘Ñ èÌáÁàí¡•¥¡ĞèÌáÁàí™±•àèÀ€À€ÌáÁàí‰½É‘•ÈµÉ…‘¥ÕÌèÄÉÁàí‰…­É½Õ¹è‘‰•…™”í½±½ÈèŒÅÑ•àí‘¥ÍÁ±…äéÉ¥íÁ±…”µ¥Ñ•µÌé•¹Ñ•Èí™½¹Ğµİ•¥¡ĞèäÀÁô¹¥‘•¹Ñ¥Ñåí‘¥ÍÁ±…äéÉ¥í…ÀèÍÁàíµ¥¸µİ¥‘Ñ èÀí™±•àèÅô¹¥‘•¹Ñ¥ÑäÍÑÉ½¹í™½¹ĞµÍ¥é”èÄÍÁáô¹¥‘•¹Ñ¥ÑäÍµ…±±í™½¹ĞµÍ¥é”èÄÁÁàí½±½ÈèŒØĞÜĞáˆí½Ù•É™±½ÜµİÉ…Àé…¹åİ¡•É•ô¹ÍÑ…ÑÕÍí™½¹ĞµÍ¥é”èÄÁÁàíÑ•áĞµÑÉ…¹Í™½É´éÕÁÁ•É…Í”í™½¹Ğµİ•¥¡ĞèäÀÀí‰½É‘•ÈµÉ…‘¥ÕÌèÈÁÁàíÁ…‘‘¥¹œèÕÁà€åÁàí‰…­É½Õ¹è‘™”Üí½±½ÈèŒÄØØÔÌÑô¹ÍÑ…ÑÕÌ¹ÍÕÍÁ•¹‘•‘í‰…­É½Õ¹è™•”É”Èí½±½ÈèŒääÅˆÅ‰ô¹É½±”µÉ¥‘í‘¥ÍÁ±…äéÉ¥íÉ¥µÑ•µÁ±…Ñ”µ½±Õµ¹ÌéÉ•Á•…Ğ Ì±µ¥¹µ…à À°Å™È¤¤í…ÀèÄÑÁáô¹É½±”µ…É‘íµ…É¥¸èÀíµ¥¸µİ¥‘Ñ èÁô¹É½±”µµ…É¬¹½İ¹•Éí‰…­É½Õ¹è‘‰•…™”í½±½ÈèŒÅÑ•áô¹É½±”µµ…É¬¹µ½‘•É…Ñ½Éí‰…­É½Õ¹è™•˜ÍŒÜí½±½ÈèŒäÈĞÀÁ•ô¹É½±”µµ…É¬¹ÍÕÁÁ½ÉÑí‰…­É½Õ¹è‘™”Üí½±½ÈèŒÄØØÔÌÑô¹É½±”µ†ÚîÆ­y