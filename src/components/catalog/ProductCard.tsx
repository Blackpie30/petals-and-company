"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { ProductCardDTO } from "@/contracts";
import { useStorefrontChrome } from "@/components/chrome/StorefrontProvider";
import { ProductCardView } from "./ProductCardView";

interface ProductCardProps {
  item: ProductCardDTO;
  previewMode?: boolean;
}

export function ProductCard({ item, previewMode = false }: ProductCardProps) {
  const tCatalog = useTranslations("catalog");
  const { isWishlisted, toggleWishlist, addVariantToCart } =
    useStorefrontChrome();
  const [adding, setAdding] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  const isOutOfStock = item.in_stock_sizes.length === 0;

  async function handleQuickAdd(e: React.MouseEvent<HTMLButtonElement>) {
    e.preventDefault();
    e.stopPropagation();
    if (previewMode || adding || isOutOfStock) return;

    setAdding(true);
    try {
      await addVariantToCart(item.default_variant_id, 1);
      setJustAdded(true);
      window.setTimeout(() => setJustAdded(false), 1600);
    } finally {
      setAdding(false);
    }
  }

  return (
    <ProductCardView
      item={item}
      wishlisted={isWishlisted(item.id)}
      adding={adding}
      justAdded={justAdded}
      previewMode={previewMode}
      onToggleWishlist={() => toggleWishlist(item.id)}
      onQuickAdd={handleQuickAdd}
      labels={{
        featuredBadge: tCatalog("featuredBadge"),
        unstitchedBadge: tCatalog("unstitchedBadge"),
        priorLowestLabel: tCatalog("priorLowestLabel"),
        discountOff: tCatalog("discountOff"),
        addToBag: tCatalog("addToBag"),
        addedToBag: tCatalog("addedToBag"),
        addWishlist: tCatalog("addWishlist"),
        removeWishlist: tCatalog("removeWishlist"),
      }}
    />
  );
}
