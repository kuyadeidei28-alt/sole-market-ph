"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { supabase } from "@/lib/supabase";

const desktopGroups = [
  { label: "OVERVIEW", items: [
    { href: "/admin", label: "Dashboard", icon: "âŒ‚" },
    { href: "/admin/analytics", label: "Marketplace Analytics", icon: "â–¥" },
  ]},
  { label: "MARKETPLACE", items: [
    { href: "/admin#pending-products", label: "Product Reviews", icon: "â–£" },
    { href: "/admin#subscription-control", label: "Subscription Control", icon: "â™›" },
    { href: "/admin/verifications", label: "Seller Verification", icon: "âœ“" },
    { href: "/admin/referrals", label: "Partners & Referrals", icon: "â†—" },
  ]},
  { label: "COMMUNITY & SUPPORT", items: [
    { href: "/admin/announcements", label: "Announcements", icon: "â—‰" },
    { href: "/admin/reports", label: "Reports & Bans", icon: "âš‘" },
    { href: "/admin/support", label: "Support Inbox", icon: "âœ‰" },
    { href: "/admin/deletion-requests", label: "Deletion Requests", icon: "âŒ«" },
  ]},
  { label: "SYSTEM & SECURITY", items: [
    { href: "/admin/activity-logs", label: "Activity Logs", icon: "â‰¡" },
    { href: "/admin/roles", label: "Roles & Permissions", icon: "â™™" },
    { href: "/admin/security", label: "Security Settings", icon: "â—‡" },
  ]},
];
const mobileItems = [
  { href: "/admin", label: "Dashboard", short: "Home", icon: ¶»§q«^u…‘‘¥¹œèÄÉÁà€ÄÑÁàí‰½É‘•ÈµÉ…‘¥ÕÌèÄÁÁàí‰…­É½Õ¹è•™˜Ù™˜í½±½ÈèŒÄÜÑ•„Ùô(€€€€€€€€¹…‘µ¥¸µ½¹Ñ•¹Ğ…í½±½ÈèŒÀÜÕ”Õô¹…‘µ¥¸µ½¹Ñ•¹Ğ„é¡½Ù•ÉíÑ•áĞµ‘•½É…Ñ¥½¸éÕ¹‘•É±¥¹•ô(€€€€€€€€¹…‘µ¥¸µ½¹Ñ•¹Ğ‰ÕÑÑ½¸é™½ÕÌµÙ¥Í¥‰±”°¹…‘µ¥¸µ½¹Ñ•¹Ğ„é™½ÕÌµÙ¥Í¥‰±•í½ÕÑ±¥¹”èÍÁàÍ½±¥€ŒäÍŒÕ™í½ÕÑ±¥¹”µ½™™Í•ĞèÉÁáô(€€€€€€€µ•‘¥„¡µ…àµİ¥‘Ñ èäÀÁÁà¥ì¹…‘µ¥¸µÍ¥‘•‰…Éíİ¥‘Ñ èÈÈÁÁáô¹…‘µ¥¸µµ…¥¹íµ…É¥¸µ±•™ĞèÈÈÁÁáô¹…‘µ¥¸µ½¹Ñ•¹ÑíÁ…‘‘¥¹œèÈÑÁà€ÈÁÁà€ÔÁÁáô¹…‘µ¥¸µÑ½Á‰…ÉíÁ…‘‘¥¹œèÀ€ÈÁÁáõô(€€€€€€€µ•‘¥„¡µ…àµİ¥‘Ñ èØàÁÁà¥ì¹…‘µ¥¸µ…Ñ¥Ù¥ÑäµÑ…‰ÍíÁ…‘‘¥¹œèÄÉÁà€ÄÉÁà€Àí…ÀèİÁàí‘¥ÍÁ±…äéÉ¥íÉ¥µÑ•µÁ±…Ñ”µ½±Õµ¹ÌéÉ•Á•…Ğ Ğ±µ¥¹µ…à À°Å™È¤¥ô¹…‘µ¥¸µ…Ñ¥Ù¥ÑäµÑ…‰Ì…í©ÕÍÑ¥™äµ½¹Ñ•¹Ğé•¹Ñ•ÈíÁ…‘‘¥¹œèÄÅÁà€ÙÁàí™½¹ĞµÍ¥é”èÄÉÁàí…ÀèÙÁàíµ¥¸µİ¥‘Ñ èÁô¹…‘µ¥¸µ¥¹ÍÑ…±°µ‘½­í±•™ĞèÄÉÁàíÉ¥¡ĞèÄÉÁàí‰½ÑÑ½´é…±Œ ÜÙÁà€¬•¹Ø¡Í…™”µ…É•„µ¥¹Í•Ğµ‰½ÑÑ½´¤¤í©ÕÍÑ¥™äµ½¹Ñ•¹ĞéÍÁ…”µ‰•Ñİ••¸í…ÀèÄÁÁàíÁ…‘‘¥¹œèÄÅÁà€ÄÉÁáô¹…‘µ¥¸µ¥¹ÍÑ…±°µ½ÁäÍÑÉ½¹í™½¹ĞµÍ¥é”èÄÉÁáô¹…‘µ¥¸µ¥¹ÍÑ…±°µ½ÁäÍµ…±±í™½¹ĞµÍ¥é”èÄÁÁáô¹…‘µ¥¸µ¥¹ÍÑ…±°µ‘½¬ù‰ÕÑÑ½¹íÁ…‘‘¥¹œèÄÅÁà€ÄÍÁáô¹…‘µ¥¸µ¥¹ÍÑ…±°µ¡•±Áí±•™ĞèÀíÉ¥¡ĞèÀíİ¥‘Ñ é…ÕÑ½ô¹…‘µ¥¸µÍ¥‘•‰…Éí‘¥ÍÁ±…äé¹½¹•ô¹…‘µ¥¸µµ…¥¹íµ…É¥¸µ±•™ĞèÀíÁ…‘‘¥¹œµ‰½ÑÑ½´èàÉÁáô¹…‘µ¥¸µÑ½Á‰…Éí¡•¥¡ĞèØÉÁàíÁ…‘‘¥¹œèÀ€ÄÙÁáô¹…‘µ¥¸µÑ½Á‰…Èµ…Ñ¥½¹Íí…ÀèÄÁÁáô¹…‘µ¥¸µÍ•ÕÉ”µ±…‰•±í™½¹ĞµÍ¥é”èåÁáô¹…‘µ¥¸µÑ½Á‰…Èµ…Ñ¥½¹Ì…í™½¹ĞµÍ¥é”èÄÅÁáô¹…‘µ¥¸µ½¹Ñ•¹ÑíÁ…‘‘¥¹œèÄáÁà€ÄÑÁà€ÈáÁáô¹…‘µ¥¸µµ½‰¥±”µ¹…ÙíÁ½Í¥Ñ¥½¸é™¥á•í‘¥ÍÁ±…äé™±•àí±•™ĞèÀíÉ¥¡ĞèÀí‰½ÑÑ½´èÀíèµ¥¹‘•àèÔÀí‰…­É½Õ¹è™™˜í‰½É‘•ÈµÑ½ÀèÅÁàÍ½±¥€”Å”á˜ÈíÁ…‘‘¥¹œèİÁà€ÕÁà…±Œ İÁà€¬•¹Ø¡Í…™”µ…É•„µ¥¹Í•Ğµ‰½ÑÑ½´¤¤í©ÕÍÑ¥™äµ½¹Ñ•¹Ğé™±•àµÍÑ…ÉĞí…ÀèÑÁàí½Ù•É™±½Üµàé…ÕÑ¼í½Ù•ÉÍÉ½±°µ‰•¢ÚîÆ­y