"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export default function Seller() {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Basketball Shoes");
  const [brand, setBrand] = useState("Nike");
  const [listingType, setListingType] = useState<"on_hand">("on_hand");
  type ShoeSizeSystem = "US Men" | "US Women" | "EU" | "UK";
  const [selectedSizeSystems, setSelectedSizeSystems] = useState<ShoeSizeSystem[]>(["US Men"]);
  const [activeSizeSystem, setActiveSizeSystem] = useState<ShoeSizeSystem>("US Men");
  const [sizeSelections, setSizeSelections] = useState<Record<ShoeSizeSystem, string[]>>({
    "US Men": [], "US Women": [], EU: [], UK: []
  });
  const [customSize, setCustomSize] = useState("");
  const standardSizes: Record<ShoeSizeSystem, string[]> = {
    "US Men": Array.from({ length: 23 }, (_, i) => String(4 + i * 0.5)),
    "US Women": Array.from({ length: 17 }, (_, i) => String(5 + i * 0.5)),
    EU: Array.from({ length: 16 }, (_, i) => String(35 + i)),
    UK: Array.from({ length: 23 }, (_, i) => String(3 + i * 0.5))
  };
  const allSelectedSizes = selectedSizeSystems.flatMap(system => sizeSelections[system]);
  const groupedSelectedSizes = selectedSizeSystems.filter(system => sizeSelections[system].length > 0).map(system => system + ": " + sizeSelections[system].join(", "));
  function toggleSizeSystem(system: ShoeSizeSystem) {
    ¶»§q«^u”½Ý•‰ÀˆµÕ±Ñ¥Á±”½¹¡…¹”õí”€ôøì(€€€€€€€€€€€€€€€½¹ÍÐÍ•±•Ñ•€ôÉÉ…ä¹™É½´¡”¹Ñ…É•Ð¹™¥±•Ìñðmt¤ì(€€€€€€€€€€€€€€€¥˜€¡Í•±•Ñ•¹±•¹Ñ €ø€ÈÀ¤ì(€€€€€€€€€€€€€€€€€Í•Ñ5•ÍÍ…” ‰e½Ô…¸ÕÁ±½…„µ…á¥µÕ´½˜€ÐÁÉ½‘ÕÐÁ¡½Ñ½Ì¸ˆ¤ì(€€€€€€€€€€€€€€€€€”¹Ñ…É•Ð¹Ù…±Õ”€ô€ˆˆì(€€€€€€€€€€€€€€€€€Í•ÑA¡½Ñ½Ì¡mt¤ì(€€€€€€€€€€€€€€€€€É•ÑÕÉ¸ì(€€€€€€€€€€€€€€€ô(€€€€€€€€€€€€€€€Í•ÑA¡½Ñ½Ì¡Í•±•Ñ•¤ì(€€€€€€€€€€€€€õô€¼ø(€€€€€€€€€€€€ð½±…‰•°ø(€€€€€€€€€€€íÁ¡½Ñ½Ì¹±•¹Ñ €ø€À€˜˜€ñ‘¥ØÍÑå±”õíí‘¥ÍÁ±…äè‰É¥ˆ±…ÀèØ±µ…É¥¸èˆÄÉÁà€À€ÄáÁàˆ±½±½ÈèˆŒÔÈØÈÝ„ˆ±™½¹ÑM¥é”èÄÈ±½Ù•É™±½Ý]É…Àè‰…¹åÝ¡•É”‰õôø(€€€€€€€€€€€€€íÁ¡½Ñ½Ì¹µ…À ¡™¥±”°¥¹‘•à¤€ôø€ñÍÁ…¸­•äõí€‘í™¥±”¹¹…µ•ô´‘í¥¹‘•áõôÍÑå±”õííÁ…‘‘¥¹œèˆÝÁà€ÄÁÁàˆ±‰½É‘•ÈèˆÅÁàÍ½±¥€”É”á˜Àˆ±‰½É‘•ÉI…‘¥ÕÌèà±‰…­É½Õ¹èˆ˜á™…™Œ‰õôùí¥¹‘•à€¬€Åô¸í™¥±”¹¹…µ•ôð½ÍÁ…¸ø¥ô(€€€€€€€€€€€€€€ñ‰ÕÑÑ½¸±…ÍÍ9…µ”ô‰±¥ÍÑ¥¹œµÉ•µ½Ù”µÁ¡½Ñ¼ˆÑåÁ”ô‰‰ÕÑÑ½¸ˆ½¹±¥¬õì ¤€ôøìÍ•ÑA¡½Ñ½Ì¡mt¤ì¥˜€¡™¥±•%¹ÁÕÑI•˜¹ÕÉÉ•¹Ð¤™¥±•%¹ÁÕÑI•˜¹ÕÉÉ•¹Ð¹Ù…±Õ”€ô€ˆˆìõôùI•µ½Ù”…±°Á¡½Ñ½Ìð½‰ÕÑÑ½¸ø(€€€€€€€€€€€€ð½‘¥Øùô(€€€€€€€€€€ð½Í•Ñ¥½¸ø((€€€€€€€€€€ñÍ•Ñ¥½¸±…ÍÍ9…µ”ô‰±¥ÍÑ¥¹œµÕ¥‘•±¥¹•Ìˆø(€€€€€€€€€€€€ñ‘¥Ø±…ÍÍ9…µ”ô‰±¥ÍÑ¥¹œµÕ¥‘•±¥¹”µÑ¥Ñ±”ˆøñÍÁ…¸ûŠN`ð½ÍÁ…¸øñ Èù1¥ÍÑ¥¹œÕ¥‘•±¥¹•Ìð½ Èøð½‘¥Øø(€€€€€€€€€€€€ñ‘¥Ø±…ÍÍ9…µ”ô‰±¥ÍÑ¥¹œµÕ¥‘•±¥¹”µÉ¥ˆø(€€€€€€€€€€€€€€ñÀûŠrL€™¹‰ÍÀíA½ÍÐ½¹±ä…ÕÑ¡•¹Ñ¥ŒÁÉ½‘ÕÑÌ¸ð½Àø(€€€€€€€€€€€€€€ñÀûŠrL€™¹‰ÍÀíUÍ”±•…È°…ÑÕ…°ÁÉ½‘ÕÐÁ¡½Ñ½Ì¸ð½Àø(€€€€€€€€€€€€€€ñÀûŠrL€™¹‰ÍÀíAÉ½Ù¥‘”…ÕÉ…Ñ”Í¥é”…¹ÁÉ¥”‘•Ñ…¥±Ì¸ð½Àø(€€€€€€€€€€€€€€ñÀûŠrL€™¹‰ÍÀí9¼½Õ¹Ñ•É™•¥Ð°É•Á±¥„°½Èµ¥Í±•…‘¥¹œ±¥ÍÑ¥¹Ì¸ð½Àø(€€€€€€€€€€€€ð½’ÚîÆ­y