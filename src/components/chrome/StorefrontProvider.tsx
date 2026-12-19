"use client";

import dynamic from "next/dynamic";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type {
  AuthSessionDTO,
  CustomerProfileDTO,
  DPDPPurposeCode,
  Locale,
  SiteConfigDTO,
} from "@/contracts";
import { getApiClient } from "@/services/api";

const LazyAuthModal = dynamic(
  () => import("@/components/auth/AuthModal").then((mod) => mod.AuthModal),
  { ssr: false }
);

export const DPDP_STORAGE_KEY = "petals_dpdp_consents_v1";
export const WISHLIST_STORAGE_KEY = "petals_wishlist_v1";

export const DPDP_BANNER_PURPOSES = [
  "ORDER_FULFILMENT",
  "ANALYTICS_ENGAGEMENT",
  "MARKETING_WHATSAPP",
  "MARKETING_EMAIL",
  "AD_PERSONALIZATION",
] as const satisfies ReadonlyArray<DPDPPurposeCode>;

export type DPDPConsentMap = Record<
  (typeof DPDP_BANNER_PURPOSES)[number],
  boolean
>;

export const DEFAULT_UNBUNDLED_CONSENTS: DPDPConsentMap = {
  ORDER_FULFILMENT: false,
  ANALYTICS_ENGAGEMENT: false,
  MARKETING_WHATSAPP: false,
  MARKETING_EMAIL: false,
  AD_PERSONALIZATION: false,
};

interface StorefrontContextValue {
  customer: CustomerProfileDTO | null;
  cartCount: number;
  wishlistCount: number;
  wishlistIds: ReadonlyArray<string>;
  wishlistPulse: boolean;
  siteConfig: SiteConfigDTO | null;
  refreshSiteConfig: () => Promise<void>;
  isSearchOpen: boolean;
  isCartDrawerOpen: boolean;
  isMobileMenuOpen: boolean;
  isAuthModalOpen: boolean;
  isCareDrawerOpen: boolean;
  consents: DPDPConsentMap;
  analyticsConsented: boolean;
  consentHydrated: boolean;
  consentBannerOpen: boolean;
  openSearch: () => void;
  closeSearch: () => void;
  openCartDrawer: () => void;
  closeCartDrawer: () => void;
  openMobileMenu: () => void;
  closeMobileMenu: () => void;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  openCareDrawer: () => void;
  closeCareDrawer: () => void;
  refreshCartCount: () => Promise<void>;
  refreshCustomer: () => Promise<void>;
  applyAuthSession: (session: AuthSessionDTO) => Promise<void>;
  signOutCustomer: () => Promise<void>;
  toggleWishlist: (productId: string) => void;
  isWishlisted: (productId: string) => boolean;
  addVariantToCart: (variantId: string, qty?: number) => Promise<void>;
  openConsentPreferences: () => void;
  closeConsentPreferences: () => void;
  saveConsents: (next: DPDPConsentMap, locale: Locale) => Promise<void>;
}

const StorefrontContext = createContext<StorefrontContextValue | null>(null);

function parseStoredConsents(raw: string | null): DPDPConsentMap | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<DPDPConsentMap>;
    if (!parsed || typeof parsed !== "object") return null;
    const normalized: DPDPConsentMap = { ...DEFAULT_UNBUNDLED_CONSENTS };
    for (const key of DPDP_BANNER_PURPOSES) {
      normalized[key] = parsed[key] === true;
    }
    return normalized;
  } catch {
    return null;
  }
}

export function StorefrontProvider({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const [customer, setCustomer] = useState<CustomerProfileDTO | null>(null);
  const [cartCount, setCartCount] = useState(1);
  const [wishlistIds, setWishlistIds] = useState<string[]>([
    "44444444-4444-4444-8444-444444444001",
    "44444444-4444-4444-8444-444444444002",
  ]);
  const [wishlistPulse, setWishlistPulse] = useState(false);
  const [siteConfig, setSiteConfig] = useState<SiteConfigDTO | null>(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isCartDrawerOpen, setIsCartDrawerOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isCareDrawerOpen, setIsCareDrawerOpen] = useState(false);
  const [consents, setConsents] = useState<DPDPConsentMap>(
    DEFAULT_UNBUNDLED_CONSENTS
  );
  const [consentHydrated, setConsentHydrated] = useState(false);
  const [consentBannerOpen, setConsentBannerOpen] = useState(false);

  const refreshCartCount = useCallback(async () => {
    try {
      const cart = await getApiClient().cartCheckout.getCart();
      const totalQty = cart.items.reduce((sum, item) => sum + item.qty, 0);
      setCartCount(totalQty);
    } catch {
      // Keep optimistic count when offline
    }
  }, []);

  const refreshCustomer = useCallback(async () => {
    try {
      const current = await getApiClient().identity.getCurrentCustomer();
      setCustomer(current);
    } catch {
      // Unauthenticated or offline
    }
  }, []);

  const refreshSiteConfig = useCallback(async () => {
    try {
      const cfg = await getApiClient().catalog.getSiteConfig();
      setSiteConfig(cfg);
    } catch {
      // Keep current config
    }
  }, []);

  useEffect(() => {
    let active = true;
    const api = getApiClient();

    api.catalog
      .getSiteConfig()
      .then((cfg) => {
        if (active) setSiteConfig(cfg);
      })
      .catch(() => {
        // Keep SSR default
      });

    api.cartCheckout
      .getCart()
      .then((cart) => {
        if (!active) return;
        const totalQty = cart.items.reduce((sum, item) => sum + item.qty, 0);
        setCartCount(totalQty);
      })
      .catch(() => {
        // Keep optimistic count when offline
      });

    api.identity
      .getCurrentCustomer()
      .then((me) => {
        if (!active) return;
        setCustomer(me);
      })
      .catch(() => {
        // Ignore guest error
      });

    Promise.resolve().then(() => {
      if (!active || typeof window === "undefined") return;
      const storedWishlist = window.localStorage.getItem(WISHLIST_STORAGE_KEY);
      if (storedWishlist) {
        try {
          const parsed = JSON.parse(storedWishlist) as unknown;
          if (Array.isArray(parsed)) {
            setWishlistIds(
              parsed.filter((id): id is string => typeof id === "string")
            );
          }
        } catch {
          // Keep default wishlist seeds
        }
      }

      const stored = parseStoredConsents(
        window.localStorage.getItem(DPDP_STORAGE_KEY)
      );
      if (stored) {
        setConsents(stored);
        setConsentBannerOpen(false);
      } else {
        setConsentBannerOpen(true);
      }
      setConsentHydrated(true);
    });

    return () => {
      active = false;
    };
  }, []);

  const toggleWishlist = useCallback((productId: string) => {
    setWishlistIds((prev) => {
      const adding = !prev.includes(productId);
      const next = adding
        ? [...prev, productId]
        : prev.filter((id) => id !== productId);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(next));
      }
      if (adding) {
        setWishlistPulse(true);
        window.setTimeout(() => setWishlistPulse(false), 450);
      }
      return next;
    });
  }, []);

  const isWishlisted = useCallback(
    (productId: string) => wishlistIds.includes(productId),
    [wishlistIds]
  );

  const addVariantToCart = useCallback(async (variantId: string, qty = 1) => {
    const cart = await getApiClient().cartCheckout.addItem(variantId, qty);
    const totalQty = cart.items.reduce((sum, item) => sum + item.qty, 0);
    setCartCount(totalQty);
  }, []);

  const openSearch = useCallback(() => {
    setIsMobileMenuOpen(false);
    setIsCartDrawerOpen(false);
    setIsAuthModalOpen(false);
    setIsCareDrawerOpen(false);
    setIsSearchOpen(true);
  }, []);

  const closeSearch = useCallback(() => setIsSearchOpen(false), []);

  const openCartDrawer = useCallback(() => {
    setIsMobileMenuOpen(false);
    setIsSearchOpen(false);
    setIsAuthModalOpen(false);
    setIsCareDrawerOpen(false);
    setIsCartDrawerOpen(true);
  }, []);

  const closeCartDrawer = useCallback(() => setIsCartDrawerOpen(false), []);

  const openMobileMenu = useCallback(() => {
    setIsSearchOpen(false);
    setIsCartDrawerOpen(false);
    setIsAuthModalOpen(false);
    setIsCareDrawerOpen(false);
    setIsMobileMenuOpen(true);
  }, []);

  const closeMobileMenu = useCallback(() => setIsMobileMenuOpen(false), []);

  const openAuthModal = useCallback(() => {
    setIsSearchOpen(false);
    setIsCartDrawerOpen(false);
    setIsMobileMenuOpen(false);
    setIsCareDrawerOpen(false);
    setIsAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => setIsAuthModalOpen(false), []);

  const openCareDrawer = useCallback(() => {
    setIsSearchOpen(false);
    setIsCartDrawerOpen(false);
    setIsMobileMenuOpen(false);
    setIsAuthModalOpen(false);
    setIsCareDrawerOpen(true);
  }, []);

  const closeCareDrawer = useCallback(() => setIsCareDrawerOpen(false), []);

  const applyAuthSession = useCallback(
    async (session: AuthSessionDTO) => {
      setCustomer(session.customer);
      await refreshCartCount();
    },
    [refreshCartCount]
  );

  const signOutCustomer = useCallback(async () => {
    await getApiClient().identity.logout();
    setCustomer(null);
  }, []);

  const openConsentPreferences = useCallback(() => {
    setConsentBannerOpen(true);
  }, []);

  const closeConsentPreferences = useCallback(() => {
    setConsentBannerOpen(false);
  }, []);

  const saveConsents = useCallback(
    async (next: DPDPConsentMap, locale: Locale) => {
      const normalized: DPDPConsentMap = { ...DEFAULT_UNBUNDLED_CONSENTS };
      for (const purpose of DPDP_BANNER_PURPOSES) {
        normalized[purpose] = next[purpose] === true;
      }
      setConsents(normalized);
      setConsentBannerOpen(false);
      setConsentHydrated(true);

      if (typeof window !== "undefined") {
        window.localStorage.setItem(DPDP_STORAGE_KEY, JSON.stringify(normalized));
      }

      try {
        await getApiClient().identity.updateConsents({
          locale,
          consents: DPDP_BANNER_PURPOSES.map((purpose_code) => ({
            purpose_code,
            consent_given: normalized[purpose_code],
          })),
        });
      } catch {
        // Guest consent persistence remains active locally even before sign-in
      }
    },
    []
  );

  const value = useMemo<StorefrontContextValue>(
    () => ({
      customer,
      cartCount,
      wishlistCount: wishlistIds.length,
      wishlistIds,
      wishlistPulse,
      siteConfig,
      refreshSiteConfig,
      isSearchOpen,
      isCartDrawerOpen,
      isMobileMenuOpen,
      isAuthModalOpen,
      isCareDrawerOpen,
      consents,
      analyticsConsented: consents.ANALYTICS_ENGAGEMENT,
      consentHydrated,
      consentBannerOpen,
      openSearch,
      closeSearch,
      openCartDrawer,
      closeCartDrawer,
      openMobileMenu,
      closeMobileMenu,
      openAuthModal,
      closeAuthModal,
      openCareDrawer,
      closeCareDrawer,
      refreshCartCount,
      refreshCustomer,
      applyAuthSession,
      signOutCustomer,
      toggleWishlist,
      isWishlisted,
      addVariantToCart,
      openConsentPreferences,
      closeConsentPreferences,
      saveConsents,
    }),
    [
      customer,
      cartCount,
      wishlistIds,
      wishlistPulse,
      siteConfig,
      refreshSiteConfig,
      isSearchOpen,
      isCartDrawerOpen,
      isMobileMenuOpen,
      isAuthModalOpen,
      isCareDrawerOpen,
      consents,
      consentHydrated,
      consentBannerOpen,
      openSearch,
      closeSearch,
      openCartDrawer,
      closeCartDrawer,
      openMobileMenu,
      closeMobileMenu,
      openAuthModal,
      closeAuthModal,
      openCareDrawer,
      closeCareDrawer,
      refreshCartCount,
      refreshCustomer,
      applyAuthSession,
      signOutCustomer,
      toggleWishlist,
      isWishlisted,
      addVariantToCart,
      openConsentPreferences,
      closeConsentPreferences,
      saveConsents,
    ]
  );

  return (
    <StorefrontContext.Provider value={value}>
      {children}
      {isAuthModalOpen && <LazyAuthModal />}
    </StorefrontContext.Provider>
  );
}

export function useStorefrontChrome(): StorefrontContextValue {
  const ctx = useContext(StorefrontContext);
  if (!ctx) {
    throw new Error("useStorefrontChrome must be used inside StorefrontProvider");
  }
  return ctx;
}
