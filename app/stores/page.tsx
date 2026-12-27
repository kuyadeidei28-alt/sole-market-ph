"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import AccountMenu from "@/app/account-menu";
import { supabase } from "@/lib/supabase";

const FACEBOOK_GROUP_URL = "https://www.facebook.com/share/g/19rvbpYqBp/";

const communities = [
  {
    name: "VOMERO & P6000 SALE PH",
    members: "14K members",
    image: "/communities/vomero-p6000.webp",
    url: "https://www.facebook.com/share/g/19qfkKAcqe/",
    note: "Sneaker buy & sell community",
  },
  {
    name: "SOLE SLAM COMMUNITY V2",
    members: "24K members",
    image: "/communities/sole-slam.webp",
    url: "https://www.facebook.com/share/g/192bSzZ6No/",
    note: "Sneaker community",
  },
];

type FeaturedPage = { name: string; category: string; followers: string; image: string; url: string; verified: boolean; location?: string; phone?: string };
type VoiceSearchResult = { transcript?: string };
type VoiceSearchEvent = Event & { results?: ArrayLike<ArrayLike<VoiceSearchResult>> };
type VoiceSearchRecognition = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: VoiceSearchEvent) => void) | null;
  onerror: ((event: Event & { error?: string }) => void) | null;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type VoiceSearchConstructor = new () => VoiceSearchRecognition;
type VoiceSearchWindow = Window & {
  SpeechRecognition?: VoiceSearchConstructor;
  webkitSpeechRecognition?: VoiceSearchConstructor;
};

const featuredPages: FeaturedPage[] = [
  { name: "Hera Kicks", category: "Footwear Store", followers: "1.3K followers", image: "/featured-pages/hera-kicks.svg", url: "https://www.facebook.com/share/1AK92h4uay/", verified: false, location: "Cabanatuan City, Nueva Ecija", phone: "0999 425 7814" },
  { name: "Hype Classic Ph 2.0", category: "Footwear Store", followers: "9.8K followers", image: "/featured-pages/hype-classic-ph-2.svg", url: "https://www.facebook.com/share/1CWhiyGguQ/", verified: false },
  { name: "Cop Me.", category: "Footwear Store", followers: "30K followers", image: "/featured-pages/cop-me.svg", url: "https://www.facebook.com/COPMEDOPE", verified: true, location: "Santa Ana, San Mateo, Rizal", phone: "0905 175 6209" },
  { name: "Foot Action", category: "Footwear Store", followers: "7.7K followers", image: "/featured-pages/foot-action.svg", url: "https://www.facebook.com/share/19YdPEfFco/", verified: true, location: "1590 St. Paul Street, Villena Subdivision, San Vicente, Apalit, Pampanga" },
  { name: "27Kicks", category: "Footwear Store", followers: "117K followers", image: "/featured-pages/27kicks.svg", url: "https://www.facebook.com/share/1JRv8AicXV/", verified: true, location: "543 General Luna Avenue, Guinayang, San Mateo, Rizal", phone: "0949 849 1077" },
  { name: "SOLE EVERYDAY", category: "Footwear Store", followers: "3.2K followers", image: "/featured-pages/sole-everyday.svg", url: "https://www.facebook.com/share/1A3AxuHVmv/", verified: true, location: "Malolos, Bulacan" },
  { name: "YENZEN.s2", category: "Footwear Store", followers: "10K followers", image: "/featured-pages/yenzen.svg", url: "https://www.facebook.com/share/19x1xCzLCh/", verified: false },
  { name: "Toe to Trust", category: "Shopping & retail", followers: "26K followers", image: "/featured-pages/toe-to-trust.svg", url: "https://www.facebook.com/share/1BDXwirRT2/", verified: false, location: "Block 2 Lot 2 Green Fields Residences, Bulihan, Malolos, Bulacan", phone: "0975 239 5097" },
  { name: "Lesus Footwear", category: "Footwear Store", followers: "9.6K followers", image: "/featured-pages/lesus-footwear.svg", url: "https://www.facebook.com/share/1Fj9njpcc6/", verified: false, location: "772 A. Bonifacio Avenue, Cainta, Rizal", phone: "0908 153 2011" },
  { name: "SoleJam", category: "Footwear Store", followers: "1.5K followers", image: "/featured-pages/solejam.svg", url: "https://www.facebook.com/share/15574GWXNru/", verified: false, location: "Naic, Cavite" },
  { name: "POM KICKS", category: "Footwear Store", followers: "1.1K followers", image: "/featured-pages/pom-kicks.jpg", url: "https://www.facebook.com/share/1E5zi2y23R/", verified: false },
];

// Imported from the SOLE MARKET PH Stores Master List.
// Names, locations, profile photos and follower counts remain pending manual verification.
const masterListPages: FeaturedPage[] = [
  {
    "name": "Facebook Page 001",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Mandaluyong City",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1HruDXTg3f/",
    "verified": false
  },
  {
    "name": "Facebook Page 002",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "F. Martinez Avenue, Mandaluyong City",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1DeAoXSrq6/",
    "verified": false
  },
  {
    "name": "Facebook Page 003",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Brgy. San Agustin, Dasmariñas, Cavite 4114",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1ABgWeVhmV/",
    "verified": false
  },
  {
    "name": "Facebook Page 004",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1Fc64TT4vc/",
    "verified": false
  },
  {
    "name": "Facebook Page 005",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1KK8roxFSs/",
    "verified": false
  },
  {
    "name": "Facebook Page 006",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1A4LDeVzQq/",
    "verified": false
  },
  {
    "name": "Facebook Page 007",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1FNQBqVFVa/",
    "verified": false
  },
  {
    "name": "Facebook Page 008",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Mandaluyong City and Siniloan, Laguna",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1M6WVBiG1G/",
    "verified": false
  },
  {
    "name": "Facebook Page 009",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1FU7LHByhM/",
    "verified": false
  },
  {
    "name": "Facebook Page 010",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1dYZrdNZvp/",
    "verified": false
  },
  {
    "name": "Facebook Page 011",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1A5JBuRTyo/",
    "verified": false
  },
  {
    "name": "Facebook Page 012",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1F3vgiYiF2/",
    "verified": false
  },
  {
    "name": "Facebook Page 013",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1BseQhu4MS/",
    "verified": false
  },
  {
    "name": "Facebook Page 014",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1ChdUt9Lqz/",
    "verified": false
  },
  {
    "name": "Facebook Page 015",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1AKfSFU7sp/",
    "verified": false
  },
  {
    "name": "Facebook Page 016",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1HKGABkbju/",
    "verified": false
  },
  {
    "name": "Facebook Page 017",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1EdjDFRENY/",
    "verified": false
  },
  {
    "name": "Facebook Page 018",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1QDYUwQxjF/",
    "verified": false
  },
  {
    "name": "Facebook Page 019",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1F7Zp5obPP/",
    "verified": false
  },
  {
    "name": "Facebook Page 020",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1KyYpubfTn/",
    "verified": false
  },
  {
    "name": "Facebook Page 021",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/154YyVZagHk/",
    "verified": false
  },
  {
    "name": "Facebook Page 022",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1D35GReruC/",
    "verified": false
  },
  {
    "name": "Facebook Page 023",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1DYruZFMKg/",
    "verified": false
  },
  {
    "name": "Facebook Page 024",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1AQFHa4Rzt/",
    "verified": false
  },
  {
    "name": "Facebook Page 025",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1CcM2y8opC/",
    "verified": false
  },
  {
    "name": "Facebook Page 026",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1CKbp5bfbi/",
    "verified": false
  },
  {
    "name": "Facebook Page 027",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1D5uA64ux6/",
    "verified": false
  },
  {
    "name": "Facebook Page 028",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1ZP16V2ghg/",
    "verified": false
  },
  {
    "name": "Facebook Page 029",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1QzjiVthMT/",
    "verified": false
  },
  {
    "name": "Facebook Page 030",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1LFfbhNMYW/",
    "verified": false
  },
  {
    "name": "Facebook Page 031",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1CxTyLw5M6/",
    "verified": false
  },
  {
    "name": "Facebook Page 032",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1CyxEiSGpq/",
    "verified": false
  },
  {
    "name": "Facebook Page 033",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1EqgPrBmjf/",
    "verified": false
  },
  {
    "name": "Facebook Page 034",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1dEMSxSraC/",
    "verified": false
  },
  {
    "name": "Facebook Page 035",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/19YEFaBWLw/",
    "verified": false
  },
  {
    "name": "Facebook Page 036",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1DrpdNbnzw/",
    "verified": false
  },
  {
    "name": "Facebook Page 037",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1DudnM5a3J/",
    "verified": false
  },
  {
    "name": "Facebook Page 038",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/18vwu5H1WN/",
    "verified": false
  },
  {
    "name": "Facebook Page 039",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/19ofFE92Sy/",
    "verified": false
  },
  {
    "name": "Facebook Page 040",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1FXisqTHFX/",
    "verified": false
  },
  {
    "name": "Facebook Page 041",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1JsjMx2RxG/",
    "verified": false
  },
  {
    "name": "Facebook Page 042",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1AQPbM3cYk/",
    "verified": false
  },
  {
    "name": "Facebook Page 043",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1ECwNTxSjD/",
    "verified": false
  },
  {
    "name": "Facebook Page 044",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1FE4tqwpPu/",
    "verified": false
  },
  {
    "name": "Facebook Page 045",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1KFBbKQB3Y/",
    "verified": false
  },
  {
    "name": "Facebook Page 046",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1EJ17KZRrj/",
    "verified": false
  },
  {
    "name": "Facebook Page 047",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1A1JcbvJji/",
    "verified": false
  },
  {
    "name": "Facebook Page 048",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1AauPR34RD/",
    "verified": false
  },
  {
    "name": "Facebook Page 049",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1FYkhZjPsx/",
    "verified": false
  },
  {
    "name": "Facebook Page 050",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1EinYKfnYb/",
    "verified": false
  },
  {
    "name": "Facebook Page 051",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1AMGvDNRTi/",
    "verified": false
  },
  {
    "name": "Facebook Page 052",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1HvLM3Ma98/",
    "verified": false
  },
  {
    "name": "Facebook Page 053",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1AcipX1g5r/",
    "verified": false
  },
  {
    "name": "Facebook Page 054",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1D4yVtWQsi/",
    "verified": false
  },
  {
    "name": "Facebook Page 055",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1EknNECZdQ/",
    "verified": false
  },
  {
    "name": "Facebook Page 056",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1AdUD6YRsC/",
    "verified": false
  },
  {
    "name": "Facebook Page 057",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1DE968bR3Z/",
    "verified": false
  },
  {
    "name": "Facebook Page 058",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1D2LtpmbWL/",
    "verified": false
  },
  {
    "name": "Facebook Page 059",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1FVzewGp8F/",
    "verified": false
  },
  {
    "name": "Facebook Page 060",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1BYZLAJQ1i/",
    "verified": false
  },
  {
    "name": "Facebook Page 061",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1EMJ1ZTf6N/",
    "verified": false
  },
  {
    "name": "Facebook Page 062",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1NFBJWxJ3f/",
    "verified": false
  },
  {
    "name": "Facebook Page 063",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1Ph62KA3w1/",
    "verified": false
  },
  {
    "name": "Facebook Page 064",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1CuZQ2SJg8/",
    "verified": false
  },
  {
    "name": "Facebook Page 065",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1CoxxJL3d7/",
    "verified": false
  },
  {
    "name": "Facebook Page 066",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/19gNbDhKnW/",
    "verified": false
  },
  {
    "name": "Facebook Page 067",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1CNir3GAWS/",
    "verified": false
  },
  {
    "name": "Facebook Page 068",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/196HuBjDGa/",
    "verified": false
  },
  {
    "name": "Facebook Page 069",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1G7FiM9BVk/",
    "verified": false
  },
  {
    "name": "Facebook Page 070",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1ScRToWmZ3/",
    "verified": false
  },
  {
    "name": "Facebook Page 071",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1APzzAn1dE/",
    "verified": false
  },
  {
    "name": "Facebook Page 072",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1FZWvyPmxS/",
    "verified": false
  },
  {
    "name": "Facebook Page 073",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1RFhNvEPwa/",
    "verified": false
  },
  {
    "name": "Facebook Page 074",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1GAyEcSmC3/",
    "verified": false
  },
  {
    "name": "Facebook Page 075",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1LeC8Vn9p7/",
    "verified": false
  },
  {
    "name": "Facebook Page 076",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1NEJvVJZaP/",
    "verified": false
  },
  {
    "name": "Facebook Page 077",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1FEu4sLQc2/",
    "verified": false
  },
  {
    "name": "Facebook Page 078",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1bH3a7Q9cM/",
    "verified": false
  },
  {
    "name": "Facebook Page 079",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/19CjZmUpkT/",
    "verified": false
  },
  {
    "name": "Facebook Page 080",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1E3FQp2MNA/",
    "verified": false
  },
  {
    "name": "Facebook Page 081",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1AjGESjkiT/",
    "verified": false
  },
  {
    "name": "Facebook Page 082",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/19GN58GiFb/",
    "verified": false
  },
  {
    "name": "Facebook Page 083",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1BVTtk3yL9/",
    "verified": false
  },
  {
    "name": "Facebook Page 084",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1Mmf2xgLoe/",
    "verified": false
  },
  {
    "name": "Facebook Page 085",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1KAHX4pEWy/",
    "verified": false
  },
  {
    "name": "Facebook Page 086",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1TKXfzYAor/",
    "verified": false
  },
  {
    "name": "Facebook Page 087",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1Frd258Pyg/",
    "verified": false
  },
  {
    "name": "Facebook Page 088",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/154rXat2YF4/",
    "verified": false
  },
  {
    "name": "Facebook Page 089",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1A1LBSLDDg/",
    "verified": false
  },
  {
    "name": "Facebook Page 090",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1C4sTn5oF7/",
    "verified": false
  },
  {
    "name": "Facebook Page 091",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1DivQsiadn/",
    "verified": false
  },
  {
    "name": "Facebook Page 092",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/195f95neb9/",
    "verified": false
  },
  {
    "name": "Facebook Page 093",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1MUFGPV33x/",
    "verified": false
  },
  {
    "name": "Facebook Page 094",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1AVrGRGGPC/",
    "verified": false
  },
  {
    "name": "Facebook Page 095",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1AN5GtDTBb/",
    "verified": false
  },
  {
    "name": "Facebook Page 096",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1APbC2jYk2/",
    "verified": false
  },
  {
    "name": "Facebook Page 097",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1EPq4x3pBp/",
    "verified": false
  },
  {
    "name": "Facebook Page 098",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1AEpYNR8Pc/",
    "verified": false
  },
  {
    "name": "Facebook Page 099",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1JHhEBaLa5/",
    "verified": false
  },
  {
    "name": "Facebook Page 100",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1A7MEokJxv/",
    "verified": false
  },
  {
    "name": "Facebook Page 101",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1LXebb3k1B/",
    "verified": false
  },
  {
    "name": "Facebook Page 102",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1FVfrhL4Q7/",
    "verified": false
  },
  {
    "name": "Facebook Page 103",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1KeLQxFodK/",
    "verified": false
  },
  {
    "name": "Facebook Page 104",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1ENczibE2p/",
    "verified": false
  },
  {
    "name": "Facebook Page 105",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1AVrmbjpQP/",
    "verified": false
  },
  {
    "name": "Facebook Page 106",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1Evaukqcp3/",
    "verified": false
  },
  {
    "name": "Facebook Page 107",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1Cn4FQF3F4/",
    "verified": false
  },
  {
    "name": "Facebook Page 108",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/18wPoBw4pG/",
    "verified": false
  },
  {
    "name": "Facebook Page 109",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/155EMyAZupW/",
    "verified": false
  },
  {
    "name": "Facebook Page 110",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1dWZqJgPi1/",
    "verified": false
  },
  {
    "name": "Facebook Page 111",
    "category": "Footwear Store",
    "followers": "Details pending",
    "location": "Location pending",
    "image": "/sole-market-logo.svg",
    "url": "https://www.facebook.com/share/1Fbj2FTpP2/",
    "verified": false
  }
];
const allFeaturedPages: FeaturedPage[] = [...featuredPages, ...masterListPages];

export default function CommunityPage() {
  const [pageSearch, setPageSearch] = useState("");
  const [showPageApplication, setShowPageApplication] = useState(false);
  const [pageApplication, setPageApplication] = useState({ pageName: "", pageUrl: "", category: "Footwear Store", location: "", phone: "", imageUrl: "", signerName: "", signerPosition: "", consent: false });
  const [pageApplicationBusy, setPageApplicationBusy] = useState(false);
  const [pageImageFile, setPageImageFile] = useState<File | null>(null);
  const [pageApplicationMessage, setPageApplicationMessage] = useState("");
  const [pageApplicationError, setPageApplicationError] = useState("");
  const [pageCategory, setPageCategory] = useState("All");
  const [isVoiceSearching, setIsVoiceSearching] = useState(false);
  const voiceRecognitionRef = useRef<VoiceSearchRecognition | null>(null);
  const [locationBusy, setLocationBusy] = useState(false);
  const signatureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const signatureDrawingRef = useRef(false);
  const [signatureDataUrl, setSignatureDataUrl] = useState("");
  const [resolvedPages, setResolvedPages] = useState<Record<string, Partial<FeaturedPage>>>({});
  const [approvedPageUrls, setApprovedPageUrls] = useState<string[]>([]);
  const [resolverStatus, setResolverStatus] = useState("Loading authorized Stores…");

  useEffect(() => {
    let cancelled = false;
    const loadApprovedPages = async () => {
      if (!supabase) {
        setResolverStatus("Pages directory is temporarily unavailable.");
        return;
      }
      const { data, error } = await supabase
        .from("featured_facebook_pages")
        .select("page_name,page_url,category,followers,location,phone,image_url,status")
        .eq("status", "approved")
        .order("page_name", { ascending: true });
      if (cancelled) return;
      if (error) {
        setResolverStatus("Unable to load authorized Stores right now.");
        return;
      }
      const approved = (data ?? []) as Array<{
        page_name: string; page_url: string; category: string; followers: string | null;
        location: string | null; phone: string | null; image_url: string | null;
      }>;
      const next: Record<string, Partial<FeaturedPage>> = {};
      for (const item of approved) {
        next[item.page_url] = {
          name: item.page_name,
          category: item.category || "Footwear Store",
          followers: item.followers || "",
          location: item.location || undefined,
          phone: item.phone || undefined,
          image: item.image_url && !item.image_url.toLowerCase().includes("facebook.com/share/") ? item.image_url : "/sole-market-logo.svg",
        };
      }
      setResolvedPages(next);
      setApprovedPageUrls(approved.map((item) => item.page_url));
      setResolverStatus(`${approved.length} authorized Pages available.`);
    };
    void loadApprovedPages();
    return () => { cancelled = true; };
  }, []);

  async function submitFacebookPageApplication(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPageApplicationError("");
    setPageApplicationMessage("");
    if (!supabase) { setPageApplicationError("The application service is temporarily unavailable."); return; }
    const pageUrl = pageApplication.pageUrl.trim();
    let parsedUrl: URL;
    try { parsedUrl = new URL(pageUrl); } catch { setPageApplicationError("Please enter a valid Page URL."); return; }
    const pageHostname = parsedUrl.hostname.toLowerCase();
    if (pageHostname !== "facebook.com" && !pageHostname.endsWith(".facebook.com")) { setPageApplicationError("Please use a facebook.com Page URL."); return; }
    if (!signatureDataUrl) {
      setPageApplicationError("Please draw your signature in the signature box.");
      return;
    }
    setPageApplicationBusy(true);
    try {
      const { data: userResult, error: userError } = await supabase.auth.getUser();
      if (userError || !userResult.user) throw new Error("Please sign in to your SOLE MARKET PH seller account first.");
      const { data: profile, error: profileError } = await supabase.from("profiles").select("role").eq("id", userResult.user.id).maybeSingle();
      if (profileError) throw profileError;
      if (profile?.role !== "seller") throw new Error("Only registered SOLE MARKET PH sellers can submit a Facebook Page.");
      let uploadedImagePath: string | null = null;
      let uploadedImageUrl: string | null = null;
      if (pageImageFile) {
        if (!["image/jpeg", "image/png", "image/webp"].includes(pageImageFile.type)) throw new Error("Please upload a JPG, PNG, or WEBP image.");
        if (pageImageFile.size > 5 * 1024 * 1024) throw new Error("Profile picture must be 5 MB or smaller.");
        const extension = pageImageFile.type === "image/png" ? "png" : pageImageFile.type === "image/webp" ? "webp" : "jpg";
        uploadedImagePath = `${userResult.user.id}/featured-page-${crypto.randomUUID()}.${extension}`;
        const { error: uploadError } = await supabase.storage.from("product-images").upload(uploadedImagePath, pageImageFile, { upsert: false, contentType: pageImageFile.type });
        if (uploadError) throw uploadError;
        uploadedImageUrl = supabase.storage.from("product-images").getPublicUrl(uploadedImagePath).data.publicUrl;
      }
      const { error: insertError } = await supabase.from("featured_facebook_pages").insert({
        page_name: pageApplication.pageName.trim(),
        page_url: pageUrl,
        category: pageApplication.category,
        location: pageApplication.location.trim() || null,
        phone: pageApplication.phone.trim() || null,
        image_url: uploadedImageUrl,
        submitted_by: userResult.user.id,
        status: "pending_review",
        signer_full_name: pageApplication.signerName.trim(),
        signer_position: pageApplication.signerPosition,
        signature_data_url: signatureDataUrl,
        agreement_version: "facebook-page-authorization-v1",
        consented_at: new Date().toISOString(),
        authorization_confirmed: true,
        is_legacy_listing: false,
      });
      if (insertError) {
        if (uploadedImagePath) await supabase.storage.from("product-images").remove([uploadedImagePath]);
        if (insertError.code === "23505") throw new Error("This Page URL has already been submitted.");
        throw insertError;
      }
      setPageApplicationMessage("Application submitted! It is now waiting for SOLE MARKET PH admin review.");
      setPageApplication({ pageName: "", pageUrl: "", category: "Footwear Store", location: "", phone: "", imageUrl: "", signerName: "", signerPosition: "", consent: false });
      setSignatureDataUrl("");
      setPageImageFile(null);
      setShowPageApplication(false);
    } catch (error) {
      setPageApplicationError(error instanceof Error ? error.message : "Unable to submit the application right now.");
    } finally {
      setPageApplicationBusy(false);
    }
  }

  const displayedFeaturedPages = useMemo(() => {
    const publicDetailsByName: Record<string, Partial<FeaturedPage>> = {
      "Kicks 'N Things | Carmona": { location: "Mabuhay, Carmona, Cavite", phone: "0976 486 9640" },
      "Kicks 'N Things": { location: "Mabuhay, Carmona, Cavite", phone: "0976 486 9640" },
      "igotshoe.ph | Mandaluyong": { location: "Mandaluyong City" },
      "igotshoe.ph": { location: "Mandaluyong City" },
      "Sneaker_emss | Mandaluyong": { location: "F. Martinez Avenue, Mandaluyong City" },
      "Sneaker_emss": { location: "F. Martinez Avenue, Mandaluyong City" },
      "Secret Retro’s | Pasay City": { location: "Pasay City" },
      "Secret Retro's | Pasay City": { location: "Pasay City" },
      "EA’s Collectives | Marikina City": { location: "Marikina City" },
      "EA's Collectives | Marikina City": { location: "Marikina City" },
      "Lucas Shoes and Apparel | Malabon": { location: "Malabon City" },
      "Solelace | Mandaluyong": { location: "Mandaluyong City" },
      "Solelace": { location: "Mandaluyong City" },
      "SoLe Step MNL. | Pasig": { location: "Pasig City" },
      "SoLe Step MNL.": { location: "Pasig City" },
      "Shoeboxph": { location: "Unnamed Road, Kawit, Cavite", phone: "0966 893 5354" },
      "Kicksgenic | Las Piñas": { location: "Las Piñas City" },
      "Kicksgenic": { location: "Las Piñas City" },
      "WantWaffles? | Mabalacat": { location: "Mabalacat Public Market, Mabalacat, Pampanga" },
      "WantWaffles?": { location: "Mabalacat Public Market, Mabalacat, Pampanga" },
      "Paired Up MNL": { location: "Tomas Morato, Quezon City; Unbox Greenhills, 2F Promenade Mall" },
      "KickswithMarc2026 | Dasmariñas": { location: "Dasmariñas, Cavite" },
      "KickswithMarc2026": { location: "Dasmariñas, Cavite" },
      "Vans South Market | Taguig": { location: "Taguig City, 1630" },
      "Vans South Market": { location: "Taguig City, 1630" },
      "ShoeMark | Manila": { location: "Manila City" },
      "ShoeMark": { location: "Manila City" },
      "Altexlit | Manila": { location: "Manila City, 1008" },
      "Altexlit": { location: "Manila City, 1008" },
      "Shooters Grind | Pasig": { location: "Caniogan, Pasig City, 1606" },
      "Shooters Grind": { location: "Caniogan, Pasig City, 1606" },
      "Descent Kicks PH | Quezon City": { location: "Quezon City, 1100", phone: "0960 386 6724" },
      "Descent Kicks PH": { location: "Quezon City, 1100", phone: "0960 386 6724" },
      "Step On | Manila": { location: "2118 Leon Guinto Street, Malate, Manila, 1004", phone: "0949 137 1143" },
      "Step On": { location: "2118 Leon Guinto Street, Malate, Manila, 1004", phone: "0949 137 1143" },
      "Deadstock Dreams Co. | Antipolo": { location: "Antipolo City, Rizal, 1870" },
      "Deadstock Dreams Co.": { location: "Antipolo City, Rizal, 1870" },
      "Bless the Hustle | Pasay City": { location: "Pasay City", phone: "0928 416 7864" },
      "Bless the Hustle": { location: "Pasay City", phone: "0928 416 7864" },
      "AD Sneakers | Malolos": { location: "Unit A, Purok 5 Hagonoy St, Malolos, Bulacan", phone: "0916 250 9992" },
      "AD Sneakers": { location: "Unit A, Purok 5 Hagonoy St, Malolos, Bulacan", phone: "0916 250 9992" },
      "SoleEater.PH | Bulacan": { location: "Pandi, Bulacan" },
      "SoleEater.PH": { location: "Pandi, Bulacan" },
      "Gotcha Kicks": { location: "738 Raxabago St, Tondo, Manila", phone: "0909 875 5005" },
      "Shop n Cop PH | Pasay City": { location: "Gunamela Street, Maricaban, Pasay City, 1300", phone: "0916 307 0371" },
      "Shop n Cop PH": { location: "Gunamela Street, Maricaban, Pasay City, 1300", phone: "0916 307 0371" },
      "Sole So Blessed | Muntinlupa City": { location: "195 D. Manuel L. Quezon, Buli, Muntinlupa City, 1771", phone: "0917 650 3358" },
      "Sole So Blessed": { location: "195 D. Manuel L. Quezon, Buli, Muntinlupa City, 1771", phone: "0917 650 3358" },
      "Life'Kicks MNL": { location: "P18, Villamor Air Base, Pasay City, 1309", phone: "0945 978 6091" },
      "Life'Kicks MNL |": { location: "P18, Villamor Air Base, Pasay City, 1309", phone: "0945 978 6091" },
      "Sole Mate PH | Cabuyao": { location: "Blk 29 Lot 128, Mabuhay Phase 5, Mamatid, Cabuyao City, Laguna" },
      "Sole Mate PH": { location: "Blk 29 Lot 128, Mabuhay Phase 5, Mamatid, Cabuyao City, Laguna" },
      "Sole Unbox MNL | Las Piñas": { location: "41 Diamond, Balingasa, Quezon City" },
      "Sole Unbox MNL": { location: "41 Diamond, Balingasa, Quezon City" },
      "E&G Drip Shop | Quezon City": { location: "8 San Simon, Brgy. Holy Spirit, Quezon City, 1127", phone: "0935 690 7374" },
      "E&G Drip Shop": { location: "8 San Simon, Brgy. Holy Spirit, Quezon City, 1127", phone: "0935 690 7374" },
      "CardinalZ | Bacoor": { location: "Blk 4 Lot 19, Petunia Street, Bon Air Homes, Molino III, Bacoor, Cavite, 4102", phone: "0916 598 8143" },
      "CardinalZ": { location: "Blk 4 Lot 19, Petunia Street, Bon Air Homes, Molino III, Bacoor, Cavite, 4102", phone: "0916 598 8143" },
      "MORE PAIRS | Imus": { location: "5 Yakal Street, Dimasalang Subdivision, Poblacion IV-C, Imus, Cavite, 4103" },
      "MORE PAIRS": { location: "5 Yakal Street, Dimasalang Subdivision, Poblacion IV-C, Imus, Cavite, 4103" },
      "Sole District MNL | Santa Maria": { location: "GP Mall, Santa Clara Bypass, Santa Maria, Bulacan, 3022", phone: "0997 861 2454" },
      "Sole District MNL": { location: "GP Mall, Santa Clara Bypass, Santa Maria, Bulacan, 3022", phone: "0997 861 2454" },
      "LNR SOLED STEAL | Las Piñas": { location: "Unit 3, 15 Verdant Road, Verdant Subdivision, Pamplona Tres, Las Piñas, 1740", phone: "0907 283 8597" },
      "LNR SOLED STEAL": { location: "Unit 3, 15 Verdant Road, Verdant Subdivision, Pamplona Tres, Las Piñas, 1740", phone: "0907 283 8597" },
      "SHBOX Philippines | Manila": { location: "Unit 3A, 3676 Buenos Aires Street, Sampaloc, Manila, 1008", phone: "0952 458 9836" },
      "SHBOX Philippines": { location: "Unit 3A, 3676 Buenos Aires Street, Sampaloc, Manila, 1008", phone: "0952 458 9836" },
      "N2Sole | Manila": { location: "2318 Nickel Street, San Andres Bukid, Manila, 1017", phone: "0907 091 0824" },
      "N2Sole": { location: "2318 Nickel Street, San Andres Bukid, Manila, 1017", phone: "0907 091 0824" },
      "Ghost Kicks | Olongapo": { location: "51 E 18th Street, Olongapo City, Zambales, 2200", phone: "0906 435 8295" },
      "Ghost Kicks": { location: "51 E 18th Street, Olongapo City, Zambales, 2200", phone: "0906 435 8295" },
      "Sole Nation": { location: "56 Ilang-Ilang, Las Piñas, 1747" },
    };
    const legacyApprovedPages = allFeaturedPages.filter((page) => approvedPageUrls.includes(page.url));
    const legacyUrls = new Set(legacyApprovedPages.map((page) => page.url));
    const newlySubmittedApprovedPages: FeaturedPage[] = approvedPageUrls
      .filter((url) => !legacyUrls.has(url))
      .map((url) => {
        const resolved = resolvedPages[url] ?? {};
        return {
          name: resolved.name || "Facebook Page",
          category: resolved.category || "Footwear Store",
          followers: resolved.followers || "",
          image: resolved.image || "/sole-market-logo.svg",
          url,
          verified: true,
          location: resolved.location,
          phone: resolved.phone,
        };
      });
    return [...legacyApprovedPages, ...newlySubmittedApprovedPages].map((page) => {
      const resolved = resolvedPages[page.url];
      const merged = resolved ? { ...page, ...resolved, name: resolved.name || page.name, image: resolved.image || page.image } : page;
      const normalizedName = (merged.name || "").toLocaleLowerCase();
      const matchedDetails =
        publicDetailsByName[merged.name] ??
        (normalizedName.includes("step on") ? publicDetailsByName["Step On"] : undefined) ??
        (normalizedName.includes("deadstock dreams") ? publicDetailsByName["Deadstock Dreams Co."] : undefined) ??
        (normalizedName.includes("shooters grind") ? publicDetailsByName["Shooters Grind"] : undefined) ??
        (normalizedName.includes("descent kicks") ? publicDetailsByName["Descent Kicks PH"] : undefined) ??
        (normalizedName.includes("bless the hustle") ? publicDetailsByName["Bless the Hustle"] : undefined) ??
        (normalizedName.includes("ad sneakers") ? publicDetailsByName["AD Sneakers"] : undefined) ??
        (normalizedName.includes("soleeater.ph") ? publicDetailsByName["SoleEater.PH"] : undefined) ??
        (normalizedName.includes("gotcha kicks") ? publicDetailsByName["Gotcha Kicks"] : undefined) ??
        (normalizedName.includes("shop n cop ph") ? publicDetailsByName["Shop n Cop PH"] : undefined) ??
        (normalizedName.includes("sole so blessed") ? publicDetailsByName["Sole So Blessed"] : undefined) ??
        (normalizedName.includes("life'kicks") || normalizedName.includes("lifekicks") ? publicDetailsByName["Life'Kicks MNL"] : undefined) ??
        (normalizedName.includes("sole mate ph") ? publicDetailsByName["Sole Mate PH"] : undefined) ??
        (normalizedName.includes("sole unbox") ? publicDetailsByName["Sole Unbox MNL"] : undefined) ??
        (normalizedName.includes("e&g drip shop") ? publicDetailsByName["E&G Drip Shop"] : undefined) ??
        (normalizedName.includes("cardinalz") ? publicDetailsByName["CardinalZ"] : undefined) ??
        (normalizedName.includes("more pairs") ? publicDetailsByName["MORE PAIRS"] : undefined) ??
        (normalizedName.includes("sole district") ? publicDetailsByName["Sole District MNL"] : undefined) ??
        (normalizedName.includes("lnr soled steal") ? publicDetailsByName["LNR SOLED STEAL"] : undefined) ??
        (normalizedName.includes("shbox philippines") ? publicDetailsByName["SHBOX Philippines"] : undefined) ??
        (normalizedName.includes("n2sole") ? publicDetailsByName["N2Sole"] : undefined) ??
        (normalizedName.includes("ghost kicks") ? publicDetailsByName["Ghost Kicks"] : undefined) ??
        (normalizedName.includes("sole nation") ? publicDetailsByName["Sole Nation"] : undefined);
      return { ...merged, ...(matchedDetails ?? {}) };
    });
  }, [resolvedPages, approvedPageUrls]);

  const filteredFeaturedPages = useMemo<FeaturedPage[]>(() => {
    const query = pageSearch.trim().toLocaleLowerCase();
    return (displayedFeaturedPages as FeaturedPage[]).filter((page: FeaturedPage) => {
      const searchable = [page.name, page.category, page.location ?? "", page.url, page.phone ?? ""]
        .join(" ")
        .toLocaleLowerCase();
      const matchesQuery = !query || searchable.includes(query);
      const category = (page.category || "").toLocaleLowerCase();
      const matchesCategory = pageCategory === "All"
        || (pageCategory === "Footwear Store" && /footwear|shoe|sneaker/.test(category) && !/apparel/.test(category))
        || (pageCategory === "Footwear & Apparel" && /footwear.*apparel|apparel.*footwear/.test(category))
        || (pageCategory === "Apparel" && /apparel|clothing/.test(category) && !/footwear/.test(category))
        || (pageCategory === "Sneaker Reseller" && /reseller/.test(category));
      return matchesQuery && matchesCategory;
    });
  }, [pageSearch, pageCategory, displayedFeaturedPages]);

  return (
    <>
    <header className="site-header community-site-header">
      <div className="header-inner">
        <Link className="brand" href="/" aria-label="Sole Market PH home">
          <img className="brand-mark-image" src="/sole-market-logo.svg" alt="Sole Market PH logo" />
          <span>SOLE MARKET <b>PH</b></span>
        </Link>
<nav className="main-nav" aria-label="Main navigation">
          <Link href="/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.5 5 5h14l2 5.5M4 10.5V20h16v-9.5M3 10.5c0 2 3 2 3 0 0 2 3 2 3 0 0 2 3 2 3 0 0 2 3 2 3 0 0 2 3 2 3 0"/></svg><span>Marketplace</span></Link>
          <Link href="/apparel"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4 12 2l4 2 4 2-2 5-2-1v10H8V10l-2 1-2-5 4-2Z"/></svg><span>Essentials</span></Link>
          <Link className="nav-active" href="/stores"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 6.5L8 16l2.5-6.5L16 8Z"/></svg><span>Discovery</span></Link>
          <Link href="/sole-room"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 5h16v11H8l-4 4V5Z"/><path d="M8 9h8M8 13h5"/></svg><span>Sole Room</span></Link>

          </nav>
        <div className="header-actions">
          <Link className="btn" href="/seller" style={{ order: 1, display: "inline-flex", alignItems: "center", justifyContent: "center", height: 43, minHeight: 43, padding: "0 13px", whiteSpace: "nowrap" }}>+ Post a Product</Link>
          <AccountMenu />
        </div>
      </div>
    </header>

    <main className="community-page-main" style={{ maxWidth: 980, margin: "0 auto", padding: "32px 20px 64px", boxSizing: "border-box" }}>
      <section aria-label="Discovery: find stores near you" style={{ position: "relative", overflow: "hidden", margin: "0 0 24px", padding: "clamp(16px, 3vw, 28px)", borderRadius: 20, border: "1px solid #d8e8ff", background: "linear-gradient(120deg, #ffffff 0%, #f1f7ff 58%, #e5f1ff 100%)", boxShadow: "0 8px 22px rgba(15, 72, 145, .06)" }}>
        <div style={{ position: "absolute", top: -90, right: -65, width: 210, height: 210, borderRadius: "50%", background: "rgba(37, 99, 235, .07)" }} />
        <div style={{ position: "relative", display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ flex: "1 1 0", minWidth: 0 }}>
            <p style={{ margin: "0 0 8px", color: "#075ce5", fontSize: 10, fontWeight: 900, letterSpacing: 1.5 }}>SOLE MARKET PH · DISCOVER</p>
            <h2 style={{ margin: 0, color: "#101827", fontSize: "clamp(22px, 3.4vw, 34px)", lineHeight: 1.12, fontWeight: 950, letterSpacing: "-.7px" }}><span style={{ color: "#101827" }}>DISCOVERY</span></h2>
            <p style={{ maxWidth: 480, margin: "9px 0 0", color: "#475569", fontSize: 13, lineHeight: 1.45 }}>Find stores, brands, and shops near you.</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 12px", marginTop: 13, color: "#1e3a8a", fontSize: 10, fontWeight: 800 }}>
              <span>⌖ Search by location</span><span>✓ Verified listings</span><span>▣ Stores &amp; pages</span>
            </div>
          </div>
          <div aria-hidden="true" style={{ flex: "0 0 clamp(88px, 17vw, 150px)", display: "grid", placeItems: "center" }}>
            <svg viewBox="0 0 180 180" width="100%" style={{ maxWidth: 150, overflow: "visible" }}>
              <ellipse cx="90" cy="145" rx="74" ry="18" fill="none" stroke="#93c5fd" strokeWidth="5" opacity=".75"/>
              <ellipse cx="90" cy="145" rx="53" ry="12" fill="none" stroke="#60a5fa" strokeWidth="4" opacity=".8"/>
              <ellipse cx="90" cy="145" rx="31" ry="7" fill="none" stroke="#2563eb" strokeWidth="3" opacity=".85"/>
              <path d="M90 18C62 18 43 39 43 66c0 35 47 78 47 78s47-43 47-78c0-27-19-48-47-48Z" fill="#ef2929" stroke="#c81e1e" strokeWidth="3"/>
              <circle cx="90" cy="65" r="17" fill="#fff"/>
            </svg>
          </div>
        </div>
      </section>

      <section id="featured-facebook-pages" aria-labelledby="featured-facebook-pages-title" style={{ marginBottom: 28 }}>
        <div style={{ position: "relative", display: "flex", alignItems: "center", margin: "0 0 12px", width: "100%" }}>
          <label htmlFor="featured-pages-search" style={{ position: "absolute", width: 1, height: 1, padding: 0, margin: -1, overflow: "hidden", clip: "rect(0, 0, 0, 0)", whiteSpace: "nowrap", border: 0 }}>Search stores, pages, or locations</label>
          <input
            id="featured-pages-search"
            type="search"
            value={pageSearch}
            onChange={(event) => setPageSearch(event.target.value)}
            placeholder="Search stores, pages, or locations..."
            style={{ width: "100%", height: 52, boxSizing: "border-box", border: "1px solid #b8c4d8", borderRadius: 14, padding: "0 112px 0 48px", background: "#fff", color: "#111827", fontSize: 14, outlineOffset: 2 }}
          />
          <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" style={{ position: "absolute", left: 15, color: "#182235" }} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="10.8" cy="10.8" r="7.2"/><path d="m16.2 16.2 5 5"/></svg>
          <div style={{ position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)", display: "grid", gridTemplateColumns: "40px 1px 40px", alignItems: "center", justifyItems: "center", columnGap: 6 }}>
            <button type="button" aria-label="Search stores near me" title="Near me" disabled={locationBusy} onClick={() => {
              if (!navigator.geolocation) { window.alert("Location is not supported by this browser."); return; }
              setLocationBusy(true);
              navigator.geolocation.getCurrentPosition(async (position) => {
                try {
                  const { latitude, longitude } = position.coords;
                  const response = await fetch("https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=" + latitude + "&lon=" + longitude);
                  if (!response.ok) throw new Error("Location lookup failed");
                  const place = await response.json();
                  const address = place.address || {};
                  const locality = address.city || address.town || address.municipality || address.village || address.suburb || address.county || "";
                  const region = address.state || "";
                  setPageSearch([locality, region].filter(Boolean).join(", ") || "near me");
                } catch {
                  setPageSearch("near me");
                  window.alert("Nakuha ang location mo, pero hindi ma-convert sa city name. Try searching your city or municipality.");
                } finally { setLocationBusy(false); }
              }, () => { setLocationBusy(false); window.alert("Please allow location access to find stores near you."); }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
            }} style={{ width: 40, height: 40, display: "grid", placeItems: "center", border: 0, background: "transparent", color: "#ef2929", cursor: "pointer", opacity: locationBusy ? .5 : 1 }}>
              <svg viewBox="0 0 24 24" width="23" height="23" fill="currentColor" aria-hidden="true"><path d="M12 2.2a7.2 7.2 0 0 0-7.2 7.2c0 5.1 7.2 12.4 7.2 12.4s7.2-7.3 7.2-12.4A7.2 7.2 0 0 0 12 2.2Zm0 10.1a2.9 2.9 0 1 1 0-5.8 2.9 2.9 0 0 1 0 5.8Z"/></svg>
            </button>
            <span aria-hidden="true" style={{ height: 28, width: 1, background: "#cbd5e1" }} />
            <button type="button" aria-label={isVoiceSearching ? "Stop voice search" : "Start voice search"} title={isVoiceSearching ? "Stop listening" : "Voice search"} onClick={() => {
              if (isVoiceSearching) { voiceRecognitionRef.current?.stop(); return; }
              const SpeechRecognition = (window as VoiceSearchWindow).SpeechRecognition || (window as VoiceSearchWindow).webkitSpeechRecognition;
              if (!SpeechRecognition) { window.alert("Voice search is not supported in this browser. Try Chrome."); return; }
              const recognition = new SpeechRecognition();
              voiceRecognitionRef.current = recognition;
              recognition.lang = "en-PH";
              recognition.interimResults = false;
              recognition.maxAlternatives = 1;
              recognition.onstart = () => setIsVoiceSearching(true);
              recognition.onresult = (event) => {
                const transcript = event.results?.[0]?.[0]?.transcript;
                if (transcript) setPageSearch(transcript);
              };
              recognition.onerror = () => setIsVoiceSearching(false);
              recognition.onend = () => setIsVoiceSearching(false);
              try { recognition.start(); } catch { setIsVoiceSearching(false); }
            }} style={{ width: 34, height: 36, display: "grid", placeItems: "center", border: 0, background: "transparent", color: isVoiceSearching ? "#ef2929" : "#0866e8", cursor: "pointer" }}>
              <svg viewBox="0 0 24 24" width="23" height="23" fill="currentColor" aria-hidden="true"><path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm5-3a1 1 0 1 1 2 0 7 7 0 0 1-6 6.93V21h-2v-3.07A7 7 0 0 1 5 11a1 1 0 1 1 2 0 5 5 0 0 0 10 0Z"/></svg>
            </button>
          </div>
        </div>
        <div style={{ margin: "4px 0 14px" }}>
          <button type="button" onClick={() => { setShowPageApplication((open) => !open); setPageApplicationError(""); }} style={{ width: "100%", minHeight: 48, border: 0, borderRadius: 12, background: "#075ce5", color: "#fff", fontWeight: 850, fontSize: 13, cursor: "pointer", padding: "12px 16px" }}>
            + FEATURE YOUR STORE FOR FREE
          </button>
          {showPageApplication && (
            <form onSubmit={submitFacebookPageApplication} className="featured-page-application-form" style={{ marginTop: 14, padding: 20, border: "1px solid #dbe5f2", borderRadius: 20, background: "linear-gradient(180deg, #ffffff 0%, #fbfdff 100%)", display: "grid", gap: 15, boxShadow: "0 12px 30px rgba(15, 43, 90, .07)" }}>
              <div style={{ padding: "4px 0 13px", borderBottom: "1px solid #e8edf5" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 7 }}>
                  <span aria-hidden="true" style={{ display: "grid", placeItems: "center", width: 38, height: 38, borderRadius: 12, background: "#eaf2ff", color: "#075ce5", fontSize: 20, fontWeight: 900 }}>f</span>
                  <div>
                    <h3 style={{ margin: 0, color: "#101b35", fontSize: 19, fontWeight: 850, letterSpacing: "-.35px" }}>Page Application</h3>
                    <p style={{ margin: "3px 0 0", color: "#64748b", fontSize: 12, lineHeight: 1.45 }}>Submit your store details for directory review.</p>
                  </div>
                </div>
                <p style={{ margin: "8px 0 0", color: "#64748b", fontSize: 12, lineHeight: 1.55 }}>For registered SOLE MARKET PH sellers who own or are authorized to represent the store.</p>
              </div>
              <div className="featured-page-form-top">
                <label style={{ display: "grid", alignContent: "start", gap: 6, color: "#182235", fontSize: 12, fontWeight: 800 }}>
                  Page name <span style={{ color: "#e11d48", display: "inline" }}>*</span>
                  <input type="text" required value={pageApplication.pageName} onChange={(event) => setPageApplication((current) => ({ ...current, pageName: event.target.value }))} placeholder="Enter Page name" style={{ width: "100%", minHeight: 46, boxSizing: "border-box", border: "1px solid #cbd5e1", borderRadius: 11, padding: "10px 13px", color: "#111827", background: "#fff", fontSize: 14 }} />
                </label>
                <label style={{ display: "grid", alignContent: "start", gap: 6, color: "#182235", fontSize: 12, fontWeight: 800 }}>
                  Upload your Page photo <span style={{ color: "#64748b", fontWeight: 600 }}>(optional)</span>
                  <span style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 46, boxSizing: "border-box", border: "1px dashed #9bb8e8", borderRadius: 11, padding: "8px 11px", background: "#f8fbff" }}>
                    <span aria-hidden="true" style={{ display: "grid", placeItems: "center", width: 30, height: 30, flex: "0 0 auto", borderRadius: 9, background: "#e5efff", color: "#075ce5", fontSize: 18 }}>↑</span>
                    <span style={{ minWidth: 0, color: "#075ce5", fontSize: 13, fontWeight: 800, overflowWrap: "anywhere" }}>{pageImageFile ? pageImageFile.name : "Choose Page photo"}</span>
                    <input aria-label="Upload your store profile photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setPageImageFile(event.target.files?.[0] || null)} style={{ position: "absolute", width: 1, height: 1, opacity: 0 }} />
                  </span>
                  <span style={{ color: "#64748b", fontSize: 11, fontWeight: 500, lineHeight: 1.45 }}>JPG, PNG, or WEBP · maximum 5 MB. Used as your store profile photo after admin approval.</span>
                </label>
              </div>
              {[
                ["pageUrl", "Page URL", "url", true],
                ["location", "Store location", "text", false],
                ["phone", "Contact number", "tel", false],
                ["signerName", "Owner / representative full name", "text", true],
              ].map(([key, label, type, required]) => (
                <label key={key as string} style={{ display: "grid", gap: 6, color: "#182235", fontSize: 12, fontWeight: 800 }}>
                  {label as string}{Boolean(required) && <span style={{ color: "#e11d48" }}>*</span>}
                  <input type={type as string} required={Boolean(required)} value={pageApplication[key as keyof typeof pageApplication] as string} onChange={(event) => setPageApplication((current) => ({ ...current, [key as string]: event.target.value }))} placeholder={label as string} style={{ width: "100%", minHeight: 46, boxSizing: "border-box", border: "1px solid #cbd5e1", borderRadius: 11, padding: "10px 13px", color: "#111827", background: "#fff", fontSize: 14 }} />
                </label>
              ))}
              <label style={{ display: "grid", gap: 5, color: "#182235", fontSize: 12, fontWeight: 750 }}>
                Page category
                <select value={pageApplication.category} onChange={(event) => setPageApplication((current) => ({ ...current, category: event.target.value }))} style={{ minHeight: 42, border: "1px solid #cbd5e1", borderRadius: 9, padding: "9px 11px", background: "#fff", color: "#111827" }}>
                  {["Footwear Store", "Footwear & Apparel", "Apparel", "Sneaker Reseller", "Other"].map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>
              <label style={{ display: "grid", gap: 5, color: "#182235", fontSize: 12, fontWeight: 750 }}>
                Your position / relationship to the Page
                <select required value={pageApplication.signerPosition} onChange={(event) => setPageApplication((current) => ({ ...current, signerPosition: event.target.value }))} style={{ minHeight: 42, border: "1px solid #cbd5e1", borderRadius: 9, padding: "9px 11px", background: "#fff", color: "#111827" }}>
                  <option value="">Select one</option><option value="Owner">Page owner</option><option value="Authorized Representative">Authorized representative</option>
                </select>
              </label>
              <div style={{ display: "grid", gap: 7 }}>
                <label htmlFor="featured-page-drawn-signature" style={{ color: "#182235", fontSize: 12, fontWeight: 750 }}>Draw your electronic signature</label>
                <p style={{ margin: 0, color: "#64748b", fontSize: 11 }}>Use your finger or mouse to sign inside the box. Your signature will be saved with this authorization submission.</p>
                <canvas
                  id="featured-page-drawn-signature"
                  ref={signatureCanvasRef}
                  width={900}
                  height={240}
                  aria-label="Draw electronic signature here"
                  onPointerDown={(event) => {
                    const canvas = signatureCanvasRef.current;
                    if (!canvas) return;
                    const rect = canvas.getBoundingClientRect();
                    const ctx = canvas.getContext("2d");
                    if (!ctx) return;
                    signatureDrawingRef.current = true;
                    canvas.setPointerCapture(event.pointerId);
                    ctx.strokeStyle = "#111827";
                    ctx.lineWidth = 5;
                    ctx.lineCap = "round";
                    ctx.lineJoin = "round";
                    ctx.beginPath();
                    ctx.moveTo((event.clientX - rect.left) * canvas.width / rect.width, (event.clientY - rect.top) * canvas.height / rect.height);
                  }}
                  onPointerMove={(event) => {
                    const canvas = signatureCanvasRef.current;
                    if (!canvas || !signatureDrawingRef.current) return;
                    const rect = canvas.getBoundingClientRect();
                    const ctx = canvas.getContext("2d");
                    if (!ctx) return;
                    ctx.lineTo((event.clientX - rect.left) * canvas.width / rect.width, (event.clientY - rect.top) * canvas.height / rect.height);
                    ctx.stroke();
                  }}
                  onPointerUp={() => {
                    const canvas = signatureCanvasRef.current;
                    signatureDrawingRef.current = false;
                    if (canvas) setSignatureDataUrl(canvas.toDataURL("image/png"));
                  }}
                  onPointerCancel={() => { signatureDrawingRef.current = false; }}
                  style={{ display: "block", width: "100%", height: 120, border: "1px solid #cbd5e1", borderRadius: 10, background: "#fff", touchAction: "none" }}
                />
                <button type="button" onClick={() => {
                  const canvas = signatureCanvasRef.current;
                  const ctx = canvas?.getContext("2d");
                  if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
                  setSignatureDataUrl("");
                }} style={{ justifySelf: "start", border: "1px solid #cbd5e1", borderRadius: 8, padding: "7px 12px", background: "#fff", color: "#334155", fontSize: 11, fontWeight: 750 }}>Clear signature</button>
                <span role="status" style={{ color: signatureDataUrl ? "#166534" : "#64748b", fontSize: 11 }}>{signatureDataUrl ? "Signature captured." : "No signature drawn yet."}</span>
              </div>
              <div style={{ padding: 12, borderRadius: 10, background: "#f8fafc", border: "1px solid #e2e8f0", color: "#334155", fontSize: 11, lineHeight: 1.55 }}>
                <strong>Digital Listing Authorization Agreement · Version 1</strong>
                <p style={{ margin: "6px 0" }}>I confirm that I own this Facebook Page or have authority to represent its owner. I give SOLE MARKET PH permission to display the Page name, URL, category, location and image I provide in its Featured Pages directory, and to link visitors to the original Page.</p>
                <p style={{ margin: 0 }}>This permission does not transfer ownership or grant SOLE MARKET PH access to my Facebook account or Page. SOLE MARKET PH will not request passwords or OTPs, or post, message, change settings, manage followers, or control the Page. I may request removal of this listing.</p>
              </div>
              <label style={{ display: "flex", alignItems: "flex-start", gap: 9, color: "#182235", fontSize: 12, lineHeight: 1.45 }}>
                <input type="checkbox" required checked={pageApplication.consent} onChange={(event) => setPageApplication((current) => ({ ...current, consent: event.target.checked }))} style={{ marginTop: 2 }} />
                I have read and agree to this authorization. I confirm that the information is accurate and that I am the owner or authorized representative.
              </label>
              {pageApplicationError && <p role="alert" style={{ margin: 0, color: "#b91c1c", fontSize: 12 }}>{pageApplicationError}</p>}
              <button type="submit" disabled={pageApplicationBusy || !pageApplication.consent} style={{ minHeight: 44, border: 0, borderRadius: 10, background: pageApplicationBusy ? "#94a3b8" : "#075ce5", color: "#fff", fontWeight: 850, cursor: pageApplicationBusy ? "wait" : "pointer" }}>{pageApplicationBusy ? "Submitting..." : "Submit for Admin Review"}</button>
            </form>
          )}
          {pageApplicationMessage && <p role="status" style={{ color: "#166534", fontSize: 12, margin: "8px 2px" }}>{pageApplicationMessage}</p>}
          {pageApplicationError && !showPageApplication && <p role="alert" style={{ color: "#b91c1c", fontSize: 12, margin: "8px 2px" }}>{pageApplicationError}</p>}
        </div>
        <p aria-live="polite" style={{ margin: "2px 2px 12px", color: "#64748b", fontSize: 11 }}>{resolverStatus}</p>
        <div className="community-featured-grid">
          {filteredFeaturedPages.map((page) => (
            <article key={page.url} style={{ minWidth: 0, minHeight: 268, height: "100%", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", background: "#fff", border: "1px solid #dfe5ee", borderRadius: 17, padding: "13px 9px 10px", boxSizing: "border-box", boxShadow: "0 3px 12px rgba(15,23,42,.045)" }}>
              <img src={page.image} alt={page.name + " Facebook Page profile"} width={72} height={72} loading="lazy" style={{ width: 72, height: 72, borderRadius: "50%", objectFit: "cover", border: "1px solid #e2e8f0", background: "#fff", flex: "0 0 auto" }} />
              <h3 style={{ color: "#111827", fontSize: 13, lineHeight: 1.2, fontWeight: 850, margin: "9px 0 8px", minHeight: 36, display: "flex", alignItems: "center", justifyContent: "center", overflowWrap: "anywhere" }}>
                {page.name}
                {page.verified && <span title="Facebook verified" aria-label="Facebook verified" style={{ color: "#1877F2", fontSize: 13, marginLeft: 3 }}>✓</span>}
              </h3>
              <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", borderRadius: 999, padding: "5px 8px", background: "#fff0a8", color: "#111827", fontSize: 10, lineHeight: 1.2, fontWeight: 850, minHeight: 22, maxWidth: "100%", boxSizing: "border-box" }}>{page.category && page.category !== "Facebook Page" ? page.category : "Footwear Store"}</span>
              <p style={{ color: "#374151", fontSize: 11, lineHeight: 1.3, margin: "8px 0 3px", minHeight: 15, overflowWrap: "anywhere" }}>{page.location && !/pending/i.test(page.location) ? "⌖ " + page.location : "⌖ No public location"}</p>
              <p style={{ color: "#374151", fontSize: 11, lineHeight: 1.3, margin: "2px 0 10px", minHeight: 15, overflowWrap: "anywhere" }}>{page.phone ? "☎ " + page.phone : "☎ No public number"}</p>
              <div style={{ width: "100%", display: "grid", gridTemplateRows: "40px 40px", gap: 7, marginTop: "auto" }}>
                <a href={page.url} target="_blank" rel="noopener noreferrer" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 5, width: "100%", boxSizing: "border-box", border: "1px solid #0866e8", borderRadius: 10, background: "#0866e8", color: "#fff", padding: "9px 5px", minHeight: 40, fontSize: 11, lineHeight: 1.2, fontWeight: 850, textDecoration: "none", whiteSpace: "nowrap" }}>
                  View Store ↗
                </a>
                <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([page.name, page.location].filter(Boolean).join(", ") || page.name)}`} target="_blank" rel="noopener noreferrer" aria-label={`View ${page.name} on map`} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, width: "100%", boxSizing: "border-box", border: "1px solid #0866e8", borderRadius: 10, background: "#fff", color: "#075ce5", padding: "8px 5px", minHeight: 40, fontSize: 11, lineHeight: 1.2, fontWeight: 850, textDecoration: "none", whiteSpace: "nowrap" }}>
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15M15 6v15"/></svg>
                  Map View
                </a>
              </div>
            </article>
          ))}
        </div>
        {filteredFeaturedPages.length === 0 && (
          <p role="status" style={{ margin: "12px 2px", color: "#64748b", fontSize: 13 }}>No results found. Try another store, Page, or location.</p>
        )}
      </section>


      <style>{`
        body:has(.community-page-main) {
          background: #ffffff !important;
          background-image: none !important;
        }
        .community-site-header { position: sticky !important; top: 0 !important; z-index: 1000 !important; }
        .community-page-main {
          background: #ffffff !important;
          color: #182235;
          min-height: calc(100vh - 76px);
        }

        .featured-page-form-top { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, .85fr); gap: 14px; align-items: start; }
        .featured-page-application-form input:not([type="checkbox"]):not([type="file"]), .featured-page-application-form select { transition: border-color .18s ease, box-shadow .18s ease; }
        .featured-page-application-form input:focus, .featured-page-application-form select:focus { outline: none; border-color: #2673e8 !important; box-shadow: 0 0 0 3px rgba(38,115,232,.12); }
        @media (max-width: 640px) {
          .featured-page-application-form { padding: 15px !important; border-radius: 17px !important; gap: 13px !important; }
          .featured-page-form-top { grid-template-columns: minmax(0, 1fr); gap: 12px; }
        }
        .community-featured-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
        #featured-facebook-pages { scroll-margin-top: 92px; min-width: 0; }
        #featured-pages-search { min-width: 0; max-width: 100%; }
        #featured-pages-search::placeholder { color: #7b8492; opacity: 1; }
        @media (max-width: 640px) {
          .community-hero { margin-top: 4px !important; padding: 34px 16px 30px !important; }
          .community-hero h1 { line-height: 1.08 !important; overflow-wrap: anywhere; }
          .community-hero p { letter-spacing: 2px !important; }
          #featured-facebook-pages > div[aria-label="Filter Stores by category"] {
            scrollbar-width: none;
            -ms-overflow-style: none;
            padding-bottom: 8px !important;
          }
          #featured-facebook-pages > div[aria-label="Filter Stores by category"]::-webkit-scrollbar { display: none; }
          #featured-pages-search { font-size: 13px !important; padding-left: 44px !important; padding-right: 10px !important; }
        }
        @media (max-width: 640px) {
          .community-featured-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 9px; }
          .community-featured-grid article { min-height: 268px !important; height: 100% !important; padding: 11px 6px 8px !important; border-radius: 15px !important; }
          .community-featured-grid article img { width: 62px !important; height: 62px !important; }
          .community-featured-grid article h3 { font-size: 11px !important; min-height: 34px !important; }
          .community-featured-grid article p { font-size: 9px !important; }
          .community-featured-grid article a { font-size: 10px !important; }
        }
        @media (min-width: 641px) {
          .community-featured-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
        }
        @media (max-width: 640px) {
          .community-page-main { padding: 18px 10px 40px !important; }
          .community-welcome-section { padding: 18px 14px 22px !important; border: 1px solid #e2e8f0 !important; border-radius: 16px !important; background: #fff !important; }
          .community-welcome-section > h2, .community-welcome-section > p { margin-left: 12px !important; margin-right: 12px !important; }
          .community-welcome-section > h2 { font-size: 22px !important; }
          .community-welcome-section > p { line-height: 1.55 !important; }
          .community-welcome-section > a { margin-left: 12px !important; }
        }
        .community-discussion-categories {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 9px;
        }
        @media (max-width: 420px) {
          .community-discussion-categories { gap: 6px; }
          .community-discussion-categories > div {
            min-height: 120px !important;
            padding: 10px 4px !important;
            border-radius: 14px !important;
          }
          .community-discussion-categories > div > span:first-child { font-size: 27px !important; }
        }
        /* COMMUNITY MOBILE SECTION HEADING CONSISTENCY
           Match Marketplace and Essentials section headings on phones only. */
        @media (max-width: 767px) {
          .community-page-main section[aria-labelledby="community-list-title"] h2#community-list-title {
            font-size: 25px !important;
            line-height: 1.2 !important;
            letter-spacing: -1px !important;
            font-weight: 850 !important;
          }
          .community-page-main section[aria-labelledby="community-list-title"] > div > div > p {
            font-size: 10px !important;
            line-height: 1.3 !important;
            letter-spacing: 1.5px !important;
          }
        }
      `}
      </style>
    </main>
    </>
  );
}
