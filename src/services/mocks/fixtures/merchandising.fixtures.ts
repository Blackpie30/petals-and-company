import type {
  BannerDTO,
  HomepageSectionDTO,
  Locale,
  ProductCardDTO,
  SiteConfigDTO,
} from "@/contracts";
import { getSeedCategories } from "./catalog.fixtures";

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
        is_active: false,
        sort_order: 1,
      },
      {
        id: "18181818-1818-4181-8181-181818181002",
        placement: "HOME_HERO",
        locale: "hi",
        overline: "सर्वश्रेष्ठ संग्रह",
        title: "सौम्य गरिमा,\nफूलों सी बुनाई में।",
        body: "चंदेरी और मलमल में जयपुर से हस्तनिर्मित भारतीय एथनिक परिधान।",
        cta_label: "संग्रह देखें",
        cta_href: "/c/all",
        secondary_cta_label: null,
        secondary_cta_href: null,
        media_url: "/images/hero-lineup.jpg",
        mobile_media_url: null,
        focal_point: "TOP",
        headroom_crop_pct: 18,
        edge_blend: true,
        craft_caption: null,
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
      is_active: false,
      sort_order: 1,
    },
    {
      id: "18181818-1818-4181-8181-181818181012",
      placement: "HOME_HERO",
      locale: "en",
      overline: "Best Collection",
      title: "Quiet grace,\ncrafted in petals.",
      body: "Handwoven Chanderi, mulmul & festive Indian silhouettes from Jaipur.",
      cta_label: "EXPLORE SHOP",
      cta_href: "/c/all",
      secondary_cta_label: null,
      secondary_cta_href: null,
      media_url: "/images/hero-lineup.jpg",
      mobile_media_url: null,
      focal_point: "TOP",
      headroom_crop_pct: 18,
      edge_blend: true,
      craft_caption: null,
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
      view_all_href: "/c/festive-party-wear",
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
      view_all_href: "/c/2-pcs-kurti-set?sort=popular",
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
      view_all_href: "/c/daily-wear",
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
        id: `1a1a1a1a-1a1a-41a1-81a1-1a1a1a1a${String(meta.display_order).padStart(2, "0")}${String(index).padStart(2, "0")}`,
        section_id: meta.id,
        product_id: product.id,
        pin_order: index + 1,
        is_featured_badge: product.is_featured,
        product,
      })),
    };
  });
}

export function getDefaultSiteConfig(): SiteConfigDTO {
  const categoriesEn = getSeedCategories("en");
  const categoriesHi = getSeedCategories("hi");
  const hiMap = new Map(categoriesHi.map((c) => [c.id, c]));

  return {
    brand_wordmark: "PETALS & COMPANY",
    brand_logo_url: null,
    announcement_enabled: false,
    announcement_en:
      "Complimentary domestic shipping on orders above ₹1,499 • Handcrafted in Jaipur, India",
    announcement_hi:
      "₹1,499 से अधिक के ऑर्डर पर निःशुल्क घरेलू शिपिंग • जयपुर, भारत में हस्तनिर्मित",
    search_enabled: true,
    nav_items: [
      {
        id: "nav-home",
        label_en: "Home",
        label_hi: "होम",
        href: "/",
        has_mega_menu: false,
        is_visible: true,
        sort_order: 1,
      },
      {
        id: "nav-shop",
        label_en: "Shop",
        label_hi: "संग्रह",
        href: "/c/all",
        has_mega_menu: true,
        is_visible: true,
        sort_order: 2,
      },
      {
        id: "nav-new-arrivals",
        label_en: "New Arrivals",
        label_hi: "नवीनतम संग्रह",
        href: "/c/festive-party-wear",
        has_mega_menu: false,
        is_visible: true,
        sort_order: 3,
      },
      {
        id: "nav-about",
        label_en: "About",
        label_hi: "हमारे बारे में",
        href: "/about-us",
        has_mega_menu: false,
        is_visible: true,
        sort_order: 4,
      },
    ],
    hero_eyebrow_en: "Best Collection",
    hero_eyebrow_hi: "सर्वश्रेष्ठ संग्रह",
    hero_headline_line1_en: "Quiet grace,",
    hero_headline_line2_en: "crafted in petals.",
    hero_headline_line1_hi: "सौम्य गरिमा,",
    hero_headline_line2_hi: "फूलों सी बुनाई में।",
    hero_subtitle_en:
      "Handwoven Chanderi, mulmul & festive Indian silhouettes from Jaipur.",
    hero_subtitle_hi:
      "चंदेरी और मलमल में जयपुर से हस्तनिर्मित भारतीय एथनिक परिधान।",
    hero_cta_label_en: "EXPLORE SHOP",
    hero_cta_label_hi: "संग्रह देखें",
    hero_cta_href: "/c/all",
    hero_desktop_url: "/images/hero-lineup.jpg",
    hero_mobile_url: null,
    hero_focal_point: "TOP",
    hero_headroom_crop_pct: 18,
    hero_edge_blend: true,
    homepage_sections: [
      {
        id: "sec-category-carousel",
        section_key: "CATEGORY_CAROUSEL",
        kind: "CATEGORY_CAROUSEL",
        title_en: "Shop by Silhouette",
        title_hi: "श्रेणी के अनुसार चुनें",
        subtitle_en: "Seven curated Indian ethnic edits crafted for every occasion.",
        subtitle_hi: "हर अवसर के लिए हस्तनिर्मित 7 भारतीय एथनिक श्रेणियाँ।",
        cta_label_en: "View All",
        cta_label_hi: "सभी देखें",
        cta_href: "/c/all",
        media_url: null,
        is_visible: true,
        sort_order: 1,
        is_custom: false,
      },
      {
        id: "sec-inventory-showcase",
        section_key: "INVENTORY_SHOWCASE",
        kind: "INVENTORY_SHOWCASE",
        title_en: "Signature Styles",
        title_hi: "विशेष संग्रह",
        subtitle_en: "Ready-to-wear sets & unstitched weaves in calibrated Indian sizing.",
        subtitle_hi: "सटीक भारतीय साइज़िंग में रेडी-टू-वेयर और अनस्टिच्ड परिधान।",
        cta_label_en: "Explore Catalog",
        cta_label_hi: "सभी देखें",
        cta_href: "/c/all",
        media_url: null,
        is_visible: true,
        sort_order: 2,
        is_custom: false,
      },
      {
        id: "sec-new-arrivals",
        section_key: "NEW_ARRIVALS",
        kind: "PRODUCT_CAROUSEL",
        title_en: "New Arrivals",
        title_hi: "नवीनतम संग्रह",
        subtitle_en: "Freshly finished Chanderi, mulmul & festive kurtis.",
        subtitle_hi: "जयपुर एटेलियर से नवीनतम चंदेरी व मलमल परिधान।",
        cta_label_en: "View All",
        cta_label_hi: "सभी देखें",
        cta_href: "/c/festive-party-wear",
        media_url: null,
        is_visible: true,
        sort_order: 3,
        is_custom: false,
      },
      {
        id: "sec-editorial-strip",
        section_key: "HOME_EDITORIAL_MID",
        kind: "EDITORIAL_STRIP",
        title_en: "Crafted in Jaipur",
        title_hi: "जयपुर में हस्तनिर्मित",
        subtitle_en: "Traceable handloom weaves, cotton mulmul linings, and QR provenance.",
        subtitle_hi: "प्रमाणित हैंडलूम बुनाई, मलमल अस्तर और QR प्रमाण।",
        cta_label_en: "Our Story",
        cta_label_hi: "हमारी कहानी",
        cta_href: "/about-us",
        media_url: null,
        is_visible: true,
        sort_order: 4,
        is_custom: false,
      },
    ],
    categories: categoriesEn.map((cat, idx) => {
      const hi = hiMap.get(cat.id);
      return {
        id: cat.id,
        slug: cat.slug,
        name_en: cat.name,
        name_hi: hi?.name ?? cat.name,
        piece_badge_en: cat.piece_badge,
        piece_badge_hi: hi?.piece_badge ?? cat.piece_badge,
        image_url: cat.image_url ?? null,
        is_visible: true,
        sort_order: idx + 1,
      };
    }),
    footer_columns: [
      {
        id: "col-categories",
        title_en: "Categories",
        title_hi: "श्रेणियां",
        is_visible: true,
        sort_order: 1,
        links: categoriesEn.map((cat) => ({
          id: `flink-${cat.slug}`,
          label_en: cat.name,
          label_hi: hiMap.get(cat.id)?.name ?? cat.name,
          href: `/c/${cat.slug}`,
          external: false,
          is_visible: true,
        })),
      },
      {
        id: "col-policies",
        title_en: "Quick Links & Policies",
        title_hi: "त्वरित लिंक और नीतियां",
        is_visible: true,
        sort_order: 2,
        links: [
          {
            id: "flink-terms",
            label_en: "Terms & Conditions",
            label_hi: "नियम एवं शर्तें",
            href: "/terms-and-conditions",
            external: false,
            is_visible: true,
          },
          {
            id: "flink-returns",
            label_en: "Return & Exchange Policy",
            label_hi: "रिटर्न और एक्सचेंज नीति",
            href: "/return-exchange-policy",
            external: false,
            is_visible: true,
          },
          {
            id: "flink-shipping",
            label_en: "Shipping Policy",
            label_hi: "शिपिंग नीति",
            href: "/shipping-policy",
            external: false,
            is_visible: true,
          },
          {
            id: "flink-privacy",
            label_en: "DPDP Privacy Notice",
            label_hi: "DPDP गोपनीयता सूचना",
            href: "/privacy-notice",
            external: false,
            is_visible: true,
          },
          {
            id: "flink-ccpa",
            label_en: "CCPA Dark Pattern Audit",
            label_hi: "CCPA डार्क पैटर्न ऑडिट",
            href: "/compliance/ccpa-dark-patterns",
            external: false,
            is_visible: true,
          },
          {
            id: "flink-account",
            label_en: "Track Order & Returns",
            label_hi: "ऑर्डर ट्रैक करें और रिटर्न",
            href: "/account",
            external: false,
            is_visible: true,
          },
          {
            id: "flink-about",
            label_en: "About Petals & Company",
            label_hi: "जयपुर एटेलियर परिचय",
            href: "/about-us",
            external: false,
            is_visible: true,
          },
        ],
      },
    ],
    payment_badges: [
      "UPI Intent",
      "RuPay",
      "Visa",
      "Mastercard",
      "Netbanking",
      "COD",
    ],
    social_links: [
      {
        id: "soc-instagram",
        platform: "Instagram",
        label_en: "Instagram",
        label_hi: "Instagram",
        href: "https://www.instagram.com/saragemstonep?evlk=dWtpcTFmMWtyYWg=",
        is_visible: true,
      },
      {
        id: "soc-whatsapp",
        platform: "WhatsApp",
        label_en: "WhatsApp Concierge",
        label_hi: "WhatsApp कंसीयर्ज",
        href: "https://wa.me/919983692256",
        is_visible: true,
      },
      {
        id: "soc-facebook",
        platform: "Facebook",
        label_en: "Facebook",
        label_hi: "Facebook",
        href: "https://www.facebook.com/profile.php?id=61596768471411",
        is_visible: true,
      },
    ],
    contact_hours_en: "Atelier Care: Mon–Sat, 10:00 AM – 7:00 PM IST",
    contact_hours_hi: "एटेलियर सहायता: सोम–शनि, सुबह 10:00 – शाम 7:00 IST",
    contact_phone: "+91 9983692256",
    contact_email: "petalsncompany@gmail.com",
    studio_address_en:
      "64-65 Arya Spaces, Gayatri Nagar Extension, Shipra Path, Mansarovar, Jaipur, Rajasthan 302020",
    studio_address_hi:
      "64-65 आर्य स्पेसेस, गायत्री नगर एक्सटेंशन, शिप्रा पथ, मानसरोवर, जयपुर, राजस्थान 302020",
    copyright_en:
      "© 2026 Petals and Company • Jaipur, Rajasthan. All rights reserved.",
    copyright_hi:
      "© 2026 पेटल्स एंड कंपनी • जयपुर, राजस्थान। सर्वाधिकार सुरक्षित।",
    upi_qr_image_url: null,
    upi_id: "petalsandcompany@upi",
    upi_payee_name: "Petals & Company",
    partial_cod_deposit_paise: 30000,
    updated_at: "2026-12-19T09:00:00Z",
  };
}
