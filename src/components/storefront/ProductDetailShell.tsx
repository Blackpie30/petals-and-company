"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  InventoryStreamEvent,
  Locale,
  ProductCardDTO,
  ProductDetailDTO,
  ServiceabilityDTO,
} from "@/contracts";
import { useStorefrontChrome } from "@/components/chrome/StorefrontProvider";
import {
  deriveStockStatus,
  MOCK_SSE_STOCK_EVENT,
  useInventoryStream,
} from "@/hooks/useInventoryStream";
import { useEngagementTelemetry } from "@/hooks/useEngagementTelemetry";
import { getApiClient } from "@/services/api";
import {
  ProductDetailView,
  type ProductDetailLabels,
} from "./ProductDetailView";
import { StickyMobileATCBar } from "./pdp/StickyMobileATCBar";

interface ProductDetailShellProps {
  product: ProductDetailDTO;
  locale: Locale;
  initialSelectedVariantId: string;
  initialServiceability: ServiceabilityDTO | null;
  completeTheLookItems: ReadonlyArray<ProductCardDTO>;
  similarItems: ReadonlyArray<ProductCardDTO>;
  labels: ProductDetailLabels;
}

export function ProductDetailShell({
  product,
  locale,
  initialSelectedVariantId,
  initialServiceability,
  completeTheLookItems,
  similarItems,
  labels,
}: ProductDetailShellProps) {
  const pdpContainerRef = useRef<HTMLDivElement>(null);
  const {
    analyticsConsented,
    addVariantToCart,
    toggleWishlist,
    isWishlisted,
  } = useStorefrontChrome();

  const [liveProduct, setLiveProduct] = useState<ProductDetailDTO>(product);

  useEffect(() => {
    let active = true;
    getApiClient()
      .catalog.getProductBySlug(product.slug, locale)
      .then((fresh) => {
        if (active && fresh) setLiveProduct(fresh);
      })
      .catch(() => {
        // Keep SSR snapshot
      });
    return () => {
      active = false;
    };
  }, [locale, product.slug]);

  const liveStockByVariant = useInventoryStream(
    liveProduct.id,
    liveProduct.variants
  );

  const { trackEvent } = useEngagementTelemetry({
    productId: product.id,
    analyticsConsented,
    observeRef: pdpContainerRef,
  });

  const [selectedVariantId, setSelectedVariantId] = useState(
    initialSelectedVariantId
  );
  const [addedConfirmation, setAddedConfirmation] = useState(false);
  const [notifySavedMap, setNotifySavedMap] = useState<Record<string, boolean>>(
    {}
  );
  const [pincode, setPincode] = useState(initialServiceability?.pincode ?? "302001");
  const [serviceability, setServiceability] =
    useState<ServiceabilityDTO | null>(initialServiceability);
  const [pincodeLoading, setPincodeLoading] = useState(false);
  const [pincodeError, setPincodeError] = useState<string | null>(null);

  const selectedVariant = useMemo(
    () =>
      product.variants.find((v) => v.id === selectedVariantId) ??
      product.variants[0],
    [product.variants, selectedVariantId]
  );

  const activeStock = selectedVariant
    ? liveStockByVariant[selectedVariant.id] ?? {
        available_qty: selectedVariant.available_qty,
        status: selectedVariant.stock_status,
        version: selectedVariant.inventory_version,
      }
    : { available_qty: 0, status: "OUT_OF_STOCK" as const, version: 1 };

  const isOutOfStock =
    activeStock.status === "OUT_OF_STOCK" || activeStock.available_qty <= 0;

  const handleAddToBag = useCallback(async () => {
    if (!selectedVariant || isOutOfStock) return;
    trackEvent({ eventType: "ATC_CLICK" });
    await addVariantToCart(selectedVariant.id, 1);
    setAddedConfirmation(true);
    window.setTimeout(() => setAddedConfirmation(false), 2000);
  }, [addVariantToCart, isOutOfStock, selectedVariant, trackEvent]);

  const handleNotifyRestock = useCallback(() => {
    if (!selectedVariant) return;
    setNotifySavedMap((prev) => ({
      ...prev,
      [selectedVariant.id]: true,
    }));
  }, [selectedVariant]);

  const handleToggleWishlist = useCallback(() => {
    trackEvent({ eventType: "WISHLIST_CLICK" });
    toggleWishlist(product.id);
  }, [product.id, toggleWishlist, trackEvent]);

  const handleCheckPincode = useCallback(
    async (rawPin: string) => {
      const normalized = rawPin.trim();
      if (!/^\d{6}$/.test(normalized)) {
        setPincodeError(labels.pincodeInvalid);
        return;
      }
      setPincodeLoading(true);
      setPincodeError(null);
      try {
        const result = await getApiClient().serviceability.checkPincode(
          normalized,
          {
            sku: selectedVariant?.sku_code,
            cartValuePaise: selectedVariant?.selling_price_paise,
          }
        );
        setServiceability(result);
      } catch {
        setPincodeError(labels.pincodeInvalid);
      } finally {
        setPincodeLoading(false);
      }
    },
    [labels.pincodeInvalid, selectedVariant]
  );

  const handleSimulateSseDecrease = useCallback(() => {
    if (!selectedVariant) return;
    const nextQty = Math.max(0, activeStock.available_qty - 1);
    const event: InventoryStreamEvent = {
      variant_id: selectedVariant.id,
      product_id: product.id,
      node_id: selectedVariant.primary_node_id,
      available_qty: nextQty,
      status: deriveStockStatus(nextQty),
      version: activeStock.version + 1,
      updated_at: new Date().toISOString(),
    };
    window.dispatchEvent(new CustomEvent(MOCK_SSE_STOCK_EVENT, { detail: event }));
  }, [activeStock.available_qty, activeStock.version, product.id, selectedVariant]);

  return (
    <div ref={pdpContainerRef}>
      <ProductDetailView
        product={liveProduct}
        liveStockByVariant={liveStockByVariant}
        locale={locale}
        previewMode={false}
        selectedVariantId={selectedVariant?.id ?? ""}
        onSelectVariant={setSelectedVariantId}
        wishlisted={isWishlisted(product.id)}
        onToggleWishlist={handleToggleWishlist}
        addedConfirmation={addedConfirmation}
        notifySaved={
          selectedVariant ? Boolean(notifySavedMap[selectedVariant.id]) : false
        }
        onAddToBag={handleAddToBag}
        onNotifyRestock={handleNotifyRestock}
        pincode={pincode}
        onPincodeChange={setPincode}
        onCheckPincode={handleCheckPincode}
        serviceability={serviceability}
        pincodeLoading={pincodeLoading}
        pincodeError={pincodeError}
        onZoomOpen={() => trackEvent({ eventType: "ZOOM_CLICK" })}
        onVideoPlay={() => trackEvent({ eventType: "VIDEO_PLAY" })}
        onSizeGuideOpen={() => trackEvent({ eventType: "SIZE_GUIDE_CLICK" })}
        onShare={(channel) =>
          trackEvent({ eventType: "SHARE_CLICK", shareChannel: channel })
        }
        onSimulateSseDecrease={handleSimulateSseDecrease}
        completeTheLookItems={completeTheLookItems}
        similarItems={similarItems}
        labels={labels}
      />

      {selectedVariant && (
        <StickyMobileATCBar
          sellingPricePaise={selectedVariant.selling_price_paise}
          selectedSizeCode={selectedVariant.size_code}
          isOutOfStock={isOutOfStock}
          addedConfirmation={addedConfirmation}
          notifySaved={Boolean(notifySavedMap[selectedVariant.id])}
          addToBagLabel={labels.addToBag}
          addedToBagLabel={labels.addedToBag}
          notifyMeLabel={labels.notifyMe}
          notifySavedLabel={labels.notifySaved}
          onAddToBag={handleAddToBag}
          onNotifyRestock={handleNotifyRestock}
        />
      )}
    </div>
  );
}
