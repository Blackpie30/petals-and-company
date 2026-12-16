import type {
  BannerDTO,
  HomepageSectionDTO,
  Locale,
  ProductCardDTO,
} from "@/contracts";

export function getSeedBanners(locale: Locale): BannerDTO[] {
  if (locale === "hi") {
    return [
      {
        id: "18181818-1818-4181-8181-181818181001",
        placement: "ANNOUNCEMENT_RIBBON",
        locale: "hi",
        overline: null,
        title:
          "₹1,499 से अधिक के ऑर्डर पर निःशुल्क घरेलू शिपिंग • जयपुर, भारत में हस्तनिर्मित",
        body: null,
        cta_label: null,
        cta_href: null,
        secondary_cta_label: null,
        secondary_cta_href: null,
        media_url: null,
        craft_caption: null,
        is_active: true,
        sort_order: 1,
      },
      {
        id: "18181818-1818-4181-8181-181818181002",
        placement: "HOME_HERO",
        locale: "hi",
        overline: "ऑटम विंटर '26 • जयपुर एटेलियर",
        title: "हस्तनिर्मित चंदेरी और मलमल परिधान, वस्त्र की शुद्धता के साथ।",
        body: "वॉर्म सिल्क आइवरी कैनवास पर रचा गया भारतीय एथनिक कॉउचर—100% कॉटन मलमल अस्तर, पारदर्शी घटक GSM विवरण और दोहरी भारतीय साइज़िंग (30/XS–46/4XL) के साथ।",
        cta_label: "उत्सव संग्रह देखें",
        cta_href: "/c/festive-wedding",
        secondary_cta_label: "अनस्टिच्ड 2.5m देखें",
        secondary_cta_href: "/c/unstitched-couture",
        media_url: "/images/hero/aw26-editorial.svg",
        craft_caption: "100% प्रमाणित हैंडलूम • +2.5 इंच बस्ट ईज़",
        is_active: true,
        sort_order: 1,
      },
      {
        id: "18181818-1818-4181-8181-181818181003",
        placement: "HOME_EDITORIAL_MID",
        locale: "hi",
        overline: "हैंडटैग QR प्रमाण",
        title:
          "किसी भी पेटल्स हैंगटैग को स्कैन कर शिल्प और देखभाल की जानकारी देखें।",
        body: "प्रत्येक परिधान में ISO लेवल-H QR टैग है जो बुनाई के उद्गम और जयपुर देखभाल गाइड से जोड़ता है।",
        cta_label: "जयपुर एटेलियर कहानी देखें",
        cta_href: "/about-us",
        secondary_cta_label: null,
        secondary_cta_href: null,
        media_url: null,
        craft_caption: null,
        is_active: true,
        sort_order: 1,
      },
    ];
  }

  return [
    {
      id: "18181818-1818-4181-8181-181818181011",
      placement: "ANNOUNCEMENT_RIBBON",
      locale: "en",
      overline: null,
      title:
        "Complimentary domestic shipping on orders above ₹1,499 • Handcrafted in Jaipur, India",
      body: null,
      cta_label: null,
      cta_href: null,
      secondary_cta_label: null,
      secondary_cta_href: null,
      media_url: null,
      craft_caption: null,
      is_active: true,
      sort_order: 1,
    },
    {
      id: "18181818-1818-4181-8181-181818181012",
      placement: "HOME_HERO",
      locale: "en",
      overline: "AUTUMN WINTER '26 • JAIPUR ATELIER",
      title:
        "Handwoven Chanderi & Mulmul Couture, Built on Textile Fidelity.",
      body: "Full-price artisanal ethnic wear crafted on Warm Silk Ivory looms with 100% cotton mulmul linings, transparent component GSM disclosures, and calibrated Indian sizing (30/XS–46/4XL).",
      cta_label: "Shop Festive Edit",
      cta_href: "/c/festive-wedding",
      secondary_cta_label: "Explore Unstitched 2.5m",
      secondary_cta_href: "/c/unstitched-couture",
      media_url: "/images/hero/aw26-editorial.svg",
      craft_caption: "100% Traceable Handloom • +2.5 in Bust Ease",
      is_active: true,
      sort_order: 1,
    },
    {
      id: "18181818-1818-4181-8181-181818181013",
      placement: "HOME_EDITORIAL_MID",
      locale: "en",
      overline: "HANGTAG QR PROVENANCE",
      title:
        "Scan Any Petals Hangtag to Verify Craft Origin & Care Rituals.",
      body: "Every garment carries an ISO Level-H QR hangtag linking directly to its weave origin, GSM textile matrix, and Jaipur care concierge.",
      cta_label: "Visit Jaipur Atelier Story",
      cta_href: "/about-us",
      secondary_cta_label: null,
      secondary_cta_href: null,
      media_url: null,
      craft_caption: null,
      is_active: true,
      sort_order: 1,
    },
  ];
}

export function buildSeedHomepageSections(
  locale: Locale,
  cards: ProductCardDTO[]
): HomepageSectionDTO[] {
  const sectionsMeta: ReadonlyArray<{
    id: string;
    section_key: HomepageSectionDTO["section_key"];
    title_en: string;
    title_hi: string;
    subtitle_en: string;
    subtitle_hi: string;
    view_all_href: string;
    display_order: number;
    filterFn: (card: ProductCardDTO) => boolean;
  }> = [
    {
      id: "19191919-1919-4191-8191-191919191001",
      section_key: "NEW_ARRIVALS",
      title_en: "New Festive Arrivals",
      title_hi: "नए उत्सव आगमन",
      subtitle_en:
        "Pit-loom Chanderi silks, hand-tied bandhej, and 16-kali gota patti silhouettes.",
      subtitle_hi:
        "पिट-लूम चंदेरी सिल्क, बांधनी और 16-कली गोटा पट्टी परिधान।",
      view_all_href: "/c/festive-wedding",
      display_order: 1,
      filterFn: (c) => c.featured_carousel_slots.includes("NEW_ARRIVALS"),
    },
    {
      id: "19191919-1919-4191-8191-191919191002",
      section_key: "MOST_LOVED",
      title_en: "Most Loved by Collectors",
      title_hi: "ग्राहकों की पहली पसंद",
      subtitle_en:
        "Highest active dwell and wardrobe-share styles across our ateliers.",
      subtitle_hi:
        "हमारे एटेलियर में सर्वाधिक पसंद किए गए और साझा किए गए परिधान।",
      view_all_href: "/c/suit-sets?sort=popular",
      display_order: 2,
      filterFn: (c) => c.featured_carousel_slots.includes("MOST_LOVED"),
    },
    {
      id: "19191919-1919-4191-8191-191919191003",
      section_key: "UNSTITCHED_CRAFT",
      title_en: "Unstitched Craft Editions",
      title_hi: "अनस्टिच्ड शिल्प संस्करण",
      subtitle_en:
        "Tailor to your exact fit with 2.50m Top, 2.50m Bottom & 2.25m Dupatta cuts (Flat 5% GST).",
      subtitle_hi:
        "2.50मी टॉप, 2.50मी बॉटम और 2.25मी दुपट्टा कट्स (फ्लैट 5% GST)।",
      view_all_href: "/c/unstitched-couture",
      display_order: 3,
      filterFn: (c) =>
        c.construction_type === "UNSTITCHED" ||
        c.featured_carousel_slots.includes("UNSTITCHED_CRAFT"),
    },
  ];

  return sectionsMeta.map((meta) => {
    const matched = cards.filter(meta.filterFn);
    const list = matched.length > 0 ? matched : cards;
    return {
      id: meta.id,
      section_key: meta.section_key,
      locale,
      title: locale === "hi" ? meta.title_hi : meta.title_en,
      subtitle: locale === "hi" ? meta.subtitle_hi : meta.subtitle_en,
      view_all_href: meta.view_all_href,
      layout_mode: "CAROUSEL",
      auto_fill_rule: "MANUAL_ONLY",
      display_order: meta.display_order,
      is_active: true,
      items: list.map((product, index) => ({
        id: `1a1a1a1a-1a1a-41a1-81a1-1a1a1a1a10${meta.display_order}${index}`,
        section_id: meta.id,
        product_id: product.id,
        pin_order: index + 1,
        is_featured_badge: product.is_featured,
        product,
      })),
    };
  });
}
