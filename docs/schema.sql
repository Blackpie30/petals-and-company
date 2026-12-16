-- ============================================================================
-- PETALS AND COMPANY — PRODUCTION POSTGRESQL 16+ RELATIONAL SCHEMA
-- Supports: Ethnic Multi-Piece Catalog, Dual Indian Sizing, GST 2.0,
-- 30-Day Prior Price Ledger, Multi-Node Live Inventory, Excel Bulk Import,
-- Orphan Media Staging, Owner/Employee RBAC, Cross-Purchase Return Validation,
-- Partitioned Engagement Analytics, Multi-Language, Zapier/AI Care,
-- DPDP Rules 2025 Consent Logs, Closed-Loop Vouchers, and QR Campaigns.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- DOMAIN 1: IDENTITY, OWNER/EMPLOYEE RBAC & MULTIPLE CUSTOMER ADDRESSES
-- ----------------------------------------------------------------------------

CREATE TYPE staff_role_enum AS ENUM ('OWNER', 'EMPLOYEE');
CREATE TYPE staff_approval_status_enum AS ENUM ('PENDING_APPROVAL', 'APPROVED', 'SUSPENDED');

CREATE TABLE staff_users (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email                   VARCHAR(160) UNIQUE NOT NULL,
    password_hash           TEXT NOT NULL,                          -- Argon2id
    full_name               VARCHAR(120) NOT NULL,
    role                    staff_role_enum NOT NULL,
    approval_status         staff_approval_status_enum NOT NULL DEFAULT 'PENDING_APPROVAL',
    approved_by_owner_id    UUID REFERENCES staff_users(id),
    approved_at             TIMESTAMPTZ,
    permissions_json        JSONB NOT NULL DEFAULT '[]'::jsonb,     -- Per-employee Owner-toggled permissions (e.g. inventory:stock_update, returns:validate, catalog:publish, pricing:publish, banners:publish, homepage:publish)
    permissions_updated_at  TIMESTAMPTZ,
    mfa_totp_secret_enc     TEXT NOT NULL,                          -- Encrypted TOTP secret
    is_active               BOOLEAN NOT NULL DEFAULT TRUE,
    last_login_at           TIMESTAMPTZ,
    created_by              UUID REFERENCES staff_users(id),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE staff_audit_logs (
    id                  BIGSERIAL PRIMARY KEY,
    staff_user_id       UUID NOT NULL REFERENCES staff_users(id),
    action              VARCHAR(64) NOT NULL,                   -- e.g. 'STAFF_APPROVAL','STAFF_PERMISSIONS_UPDATE','DIRECT_PUBLISH_LIVE','PROPOSAL_SUBMIT','PROPOSAL_APPROVE','INVENTORY_EDIT','PRICE_OVERRIDE','RMA_DECISION','MSG_BUTTON_CLICK'
    entity_type         VARCHAR(48) NOT NULL,
    entity_id           UUID,
    before_json         JSONB,
    after_json          JSONB,
    ip_address          INET,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()      -- Retained >= 1 year per DPDP Rule 8(3)
);
CREATE INDEX idx_staff_audit_time ON staff_audit_logs (created_at DESC);

CREATE TABLE merchandising_change_proposals (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    proposed_by_staff_id    UUID NOT NULL REFERENCES staff_users(id),
    permission_required     VARCHAR(64) NOT NULL CHECK (permission_required IN (
        'catalog:publish','pricing:publish','banners:publish','homepage:publish'
    )),
    entity_type             VARCHAR(48) NOT NULL,               -- 'PRODUCT','VARIANT_PRICE','BANNER','HOMEPAGE_SECTION'
    entity_id               UUID,
    title                   VARCHAR(200) NOT NULL,
    proposal_payload_json   JSONB NOT NULL,
    status                  VARCHAR(24) NOT NULL DEFAULT 'PENDING_REVIEW'
                            CHECK (status IN ('PENDING_REVIEW','APPROVED_PUBLISHED','REJECTED')),
    reviewed_by_owner_id    UUID REFERENCES staff_users(id),
    review_notes            TEXT,
    reviewed_at             TIMESTAMPTZ,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_merch_proposals_status ON merchandising_change_proposals (status, created_at DESC);

CREATE TABLE customers (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    account_code            VARCHAR(24) UNIQUE NOT NULL,        -- e.g. 'PNC-ACC-001942'
    email                   VARCHAR(160) UNIQUE,
    email_verified_at       TIMESTAMPTZ,
    password_hash           TEXT,                               -- Argon2id (nullable for OTP-only accounts)
    phone_e164              VARCHAR(20) UNIQUE,                 -- +91 OTP login
    phone_verified_at       TIMESTAMPTZ,
    full_name               VARCHAR(120),
    preferred_locale        VARCHAR(10) NOT NULL DEFAULT 'en',  -- 'en','hi', etc.
    preferred_size_code     VARCHAR(16),                        -- '30/XS'..'46/4XL'
    is_adult_verified       BOOLEAN NOT NULL DEFAULT TRUE,      -- DPDP Section 9 guardrail
    rto_count_lifetime      SMALLINT NOT NULL DEFAULT 0,
    cod_blocked_reason      TEXT,
    last_active_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    erasure_notice_sent_at  TIMESTAMPTZ,
    status                  VARCHAR(24) NOT NULL DEFAULT 'ACTIVE'
                            CHECK (status IN ('ACTIVE','SUSPENDED','ERASURE_PENDING','ANONYMIZED')),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (email IS NOT NULL OR phone_e164 IS NOT NULL)
);

CREATE TABLE customer_refresh_tokens (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id         UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    token_family_id     UUID NOT NULL,
    token_hash          CHAR(64) UNIQUE NOT NULL,
    expires_at          TIMESTAMPTZ NOT NULL,
    revoked_at          TIMESTAMPTZ,
    replaced_by_id      UUID REFERENCES customer_refresh_tokens(id),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_cust_refresh_family ON customer_refresh_tokens (token_family_id);

CREATE TABLE customer_addresses (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id         UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    label               VARCHAR(32) NOT NULL DEFAULT 'HOME',    -- 'HOME','WORK','GIFT','OTHER'
    recipient_name      VARCHAR(120) NOT NULL,
    phone_e164          VARCHAR(20) NOT NULL,
    address_line_1      VARCHAR(200) NOT NULL,
    address_line_2      VARCHAR(200),
    landmark            VARCHAR(120),
    city                VARCHAR(96) NOT NULL,
    state_name          VARCHAR(64) NOT NULL,
    state_code          CHAR(2),                                -- Indian GST 2-digit state code
    country_code        CHAR(2) NOT NULL DEFAULT 'IN',
    postal_code         VARCHAR(16) NOT NULL,
    is_default_shipping BOOLEAN NOT NULL DEFAULT FALSE,
    is_default_billing  BOOLEAN NOT NULL DEFAULT FALSE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_cust_addr_customer ON customer_addresses (customer_id);

-- ----------------------------------------------------------------------------
-- DOMAIN 2: STANDALONE T&C, DPDP RULES 2025 CONSENTS & DATA PRINCIPAL RIGHTS
-- ----------------------------------------------------------------------------

CREATE TABLE terms_documents (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doc_type            VARCHAR(40) NOT NULL CHECK (doc_type IN (
        'TERMS_CONDITIONS','RETURN_EXCHANGE_TC','DPDP_PRIVACY_NOTICE',
        'SHIPPING_POLICY','CCPA_DARK_PATTERN_CERTIFICATE'
    )),
    locale              VARCHAR(10) NOT NULL DEFAULT 'en',
    version             VARCHAR(24) NOT NULL,                   -- e.g. '2026.12.1'
    title               VARCHAR(180) NOT NULL,
    content_md          TEXT NOT NULL,
    is_current          BOOLEAN NOT NULL DEFAULT TRUE,
    published_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (doc_type, locale, version)
);

CREATE TABLE user_consent_logs (
    id                  BIGSERIAL PRIMARY KEY,
    customer_id         UUID REFERENCES customers(id),
    anonymous_token     VARCHAR(64),
    purpose_code        VARCHAR(40) NOT NULL CHECK (purpose_code IN (
        'ORDER_FULFILMENT','ANALYTICS_ENGAGEMENT','MARKETING_WHATSAPP',
        'MARKETING_EMAIL','AD_PERSONALIZATION','RETURN_TC_ACCEPTANCE'
    )),
    terms_document_id   UUID NOT NULL REFERENCES terms_documents(id),
    consent_given       BOOLEAN NOT NULL,
    action_type         VARCHAR(16) NOT NULL CHECK (action_type IN ('GRANTED','WITHDRAWN')),
    ip_address          INET,
    user_agent          TEXT,
    recorded_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_consent_cust_purpose ON user_consent_logs (customer_id, purpose_code, recorded_at DESC);

CREATE TABLE data_principal_requests (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id         UUID NOT NULL REFERENCES customers(id),
    request_type        VARCHAR(24) NOT NULL CHECK (request_type IN (
        'ACCESS','CORRECTION','ERASURE','GRIEVANCE','NOMINATION'
    )),
    details_text        TEXT,
    acknowledged_at     TIMESTAMPTZ,
    due_by_at           TIMESTAMPTZ NOT NULL,
    status              VARCHAR(24) NOT NULL DEFAULT 'OPEN'
                        CHECK (status IN ('OPEN','ACKNOWLEDGED','IN_PROGRESS','RESOLVED','REJECTED')),
    assigned_staff_id   UUID REFERENCES staff_users(id),
    resolution_notes    TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    resolved_at         TIMESTAMPTZ
);

-- ----------------------------------------------------------------------------
-- DOMAIN 3: MULTILINGUAL ETHNIC CATALOG, COMPONENTS, DUAL SIZING & 30D PRICE
-- ----------------------------------------------------------------------------

CREATE TYPE construction_type_enum AS ENUM ('STITCHED', 'UNSTITCHED', 'SEMI_STITCHED');
CREATE TYPE set_type_enum AS ENUM (
    'SINGLE_KURTA','TWO_PIECE_SET','THREE_PIECE_SUIT_SET','ANARKALI_DRESS',
    'BOTTOMWEAR','DUPATTA_SHAWL','SAREE','ACCESSORY'
);
CREATE TYPE component_role_enum AS ENUM ('KURTA','BOTTOM','DUPATTA','LINING','JACKET_SHRUG','BLOUSE');
CREATE TYPE size_system_enum AS ENUM ('INDIAN_BUST_DUAL', 'ALPHA_BOTTOM', 'FREE_SIZE_UNSTITCHED');

CREATE TABLE categories (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug                VARCHAR(96) UNIQUE NOT NULL,
    parent_id           UUID REFERENCES categories(id),
    show_in_toggle_bar  BOOLEAN NOT NULL DEFAULT FALSE,
    show_in_footer      BOOLEAN NOT NULL DEFAULT TRUE,
    display_order       SMALLINT NOT NULL DEFAULT 0,
    is_active           BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE category_translations (
    category_id         UUID NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
    locale              VARCHAR(10) NOT NULL,
    name                VARCHAR(96) NOT NULL,
    intro_copy_md       TEXT,
    seo_title           VARCHAR(160),
    seo_description     VARCHAR(320),
    PRIMARY KEY (category_id, locale)
);

CREATE TABLE size_charts (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    chart_code          VARCHAR(64) UNIQUE NOT NULL,
    silhouette          VARCHAR(64) NOT NULL,
    size_system         size_system_enum NOT NULL DEFAULT 'INDIAN_BUST_DUAL',
    bust_ease_inches    NUMERIC(3,1) NOT NULL DEFAULT 2.0,
    fit_guidance_note   TEXT,
    brand_mapping_json  JSONB NOT NULL DEFAULT '{}'::jsonb,     -- e.g. {"biba":"34/M","libas":"S","w":"10"}
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE size_chart_rows (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    size_chart_id               UUID NOT NULL REFERENCES size_charts(id) ON DELETE CASCADE,
    size_code                   VARCHAR(16) NOT NULL,           -- '30/XS'..'46/4XL' (extensible to '46/5XL')
    display_order               SMALLINT NOT NULL,
    body_bust_in                NUMERIC(4,1),
    body_waist_in               NUMERIC(4,1),
    body_hip_in                 NUMERIC(4,1),
    garment_bust_in             NUMERIC(4,1),
    garment_waist_in            NUMERIC(4,1),
    garment_hip_in              NUMERIC(4,1),
    garment_shoulder_in         NUMERIC(4,1),
    garment_kurta_length_in     NUMERIC(4,1),
    garment_sleeve_length_in    NUMERIC(4,1),
    garment_armhole_in          NUMERIC(4,1),
    garment_bottom_length_in    NUMERIC(4,1),
    UNIQUE (size_chart_id, size_code)
);

CREATE TABLE products (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    style_code                  VARCHAR(48) UNIQUE NOT NULL,
    slug                        VARCHAR(180) UNIQUE NOT NULL,
    category_id                 UUID NOT NULL REFERENCES categories(id),
    construction_type           construction_type_enum NOT NULL,
    set_type                    set_type_enum NOT NULL,
    occasion_tags               TEXT[] NOT NULL DEFAULT '{}',
    craft_tags                  TEXT[] NOT NULL DEFAULT '{}',
    season_code                 VARCHAR(16) NOT NULL,
    country_of_origin_code      CHAR(2) NOT NULL DEFAULT 'IN',
    hsn_code                    CHAR(8) NOT NULL,               -- GST 2.0 classification
    is_fabric_flat_5pct         BOOLEAN NOT NULL DEFAULT FALSE, -- TRUE for unstitched dress material (Ch 50-55)
    is_handicraft_shawl_5pct    BOOLEAN NOT NULL DEFAULT FALSE, -- Qualifying handmade/hand-embroidered shawl
    size_chart_id               UUID REFERENCES size_charts(id),
    model_reference_json        JSONB,
    legal_metrology_json        JSONB NOT NULL,                 -- Manufacturer, Packer, Country of Origin, Pack Contains, Net Units
    is_returnable_default       BOOLEAN NOT NULL DEFAULT TRUE,
    is_cod_eligible_default     BOOLEAN NOT NULL DEFAULT TRUE,
    featured_carousel_slots     TEXT[] NOT NULL DEFAULT '{}',
    status                      VARCHAR(28) NOT NULL DEFAULT 'DRAFT'
                                CHECK (status IN ('DRAFT','DRAFT_PENDING_MEDIA','PENDING_OWNER_APPROVAL','ACTIVE','ARCHIVED')),
    approved_by_owner_id        UUID REFERENCES staff_users(id),
    published_at                TIMESTAMPTZ,
    created_by                  UUID REFERENCES staff_users(id),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_products_origin_status ON products (country_of_origin_code, status);

CREATE TABLE product_translations (
    product_id          UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    locale              VARCHAR(10) NOT NULL,
    title               VARCHAR(240) NOT NULL,
    subtitle            VARCHAR(240),
    description_md      TEXT NOT NULL,
    wash_care           TEXT NOT NULL,
    seo_title           VARCHAR(160),
    seo_description     VARCHAR(320),
    PRIMARY KEY (product_id, locale)
);

CREATE TABLE product_components (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id              UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    component_role          component_role_enum NOT NULL,
    fabric_name             VARCHAR(96) NOT NULL,
    fiber_composition       JSONB NOT NULL,                     -- e.g. {"silk":25,"cotton":75}
    pattern_or_embroidery   VARCHAR(96),
    silhouette_fit          VARCHAR(64),
    neckline                VARCHAR(64),
    sleeve_type             VARCHAR(64),
    waist_type              VARCHAR(64),
    garment_length_label    VARCHAR(48),
    cut_length_meters       NUMERIC(4,2),                       -- Mandatory for UNSTITCHED sets
    has_lining              BOOLEAN NOT NULL DEFAULT FALSE,
    lining_fabric           VARCHAR(64),
    opacity_score           SMALLINT CHECK (opacity_score BETWEEN 1 AND 5),
    fabric_gsm              SMALLINT,
    UNIQUE (product_id, component_role)
);

CREATE TABLE product_variants (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id          UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    sku_code            VARCHAR(64) UNIQUE NOT NULL,
    ean_13              VARCHAR(14) UNIQUE,
    color_family        VARCHAR(32) NOT NULL,
    color_display_name  VARCHAR(64) NOT NULL,
    color_hex           CHAR(7) NOT NULL,
    size_code           VARCHAR(16) NOT NULL,                   -- '30/XS'..'46/4XL' or 'FREE_SIZE'
    size_sort_order     SMALLINT NOT NULL,
    mrp_paise           BIGINT NOT NULL CHECK (mrp_paise > 0),
    selling_price_paise BIGINT NOT NULL CHECK (selling_price_paise > 0),
    cost_price_paise    BIGINT,
    weight_grams        INTEGER NOT NULL DEFAULT 500,
    pkg_dimensions_cm   JSONB NOT NULL DEFAULT '{"l":32,"b":26,"h":5}'::jsonb,
    is_active           BOOLEAN NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (selling_price_paise <= mrp_paise),
    UNIQUE (product_id, color_display_name, size_code)
);

-- Immutable price ledger supporting Jan 1, 2027 30-day lowest prior price rule
CREATE TABLE variant_price_history (
    id                      BIGSERIAL PRIMARY KEY,
    variant_id              UUID NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
    mrp_paise               BIGINT NOT NULL,
    selling_price_paise     BIGINT NOT NULL,
    changed_by_staff_id     UUID REFERENCES staff_users(id),
    effective_from          TIMESTAMPTZ NOT NULL DEFAULT now(),
    effective_to            TIMESTAMPTZ
);
CREATE INDEX idx_price_hist_30d ON variant_price_history (variant_id, effective_from DESC);

CREATE TABLE product_media (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id          UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    color_display_name  VARCHAR(64) NOT NULL,
    media_type          VARCHAR(16) NOT NULL CHECK (media_type IN ('IMAGE','VIDEO_HLS')),
    s3_object_key       TEXT NOT NULL,
    width_px            INTEGER,
    height_px           INTEGER,
    content_md5         VARCHAR(64),
    alt_text            VARCHAR(240) NOT NULL,
    shot_role           VARCHAR(32) NOT NULL,                   -- 'HERO_FRONT','THREE_QUARTER','BACK','EMBROIDERY_MACRO','DUPATTA_DRAPE','UNSTITCHED_FLATLAY'
    aspect_ratio        VARCHAR(16) NOT NULL DEFAULT '4:5',
    sort_order          SMALLINT NOT NULL DEFAULT 0
);

CREATE TABLE variant_regional_prices (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    variant_id          UUID NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
    market_code         CHAR(2) NOT NULL,                       -- 'US','GB','SG','AU','AE','CA','RW'
    currency_code       CHAR(3) NOT NULL,
    mrp_minor           BIGINT NOT NULL,
    selling_price_minor BIGINT NOT NULL,
    est_duty_rate_bps   INTEGER NOT NULL DEFAULT 0,
    UNIQUE (variant_id, market_code)
);

CREATE TABLE storefront_banners (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    placement           VARCHAR(32) NOT NULL CHECK (placement IN ('ANNOUNCEMENT_RIBBON','HOME_HERO','HOME_EDITORIAL_MID')),
    locale              VARCHAR(10) NOT NULL DEFAULT 'en',
    overline            VARCHAR(120),
    title               VARCHAR(240) NOT NULL,
    body                TEXT,
    cta_label           VARCHAR(96),
    cta_href            VARCHAR(240),
    secondary_cta_label VARCHAR(96),
    secondary_cta_href  VARCHAR(240),
    media_url           TEXT,
    craft_caption       VARCHAR(160),
    is_active           BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order          SMALLINT NOT NULL DEFAULT 0,
    updated_by_staff_id UUID REFERENCES staff_users(id),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_storefront_banners_active ON storefront_banners (placement, locale, is_active);

CREATE TABLE homepage_sections (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    section_key         VARCHAR(48) UNIQUE NOT NULL,            -- e.g. 'NEW_ARRIVALS','MOST_LOVED','UNSTITCHED_CRAFT'
    locale              VARCHAR(10) NOT NULL DEFAULT 'en',
    title               VARCHAR(160) NOT NULL,
    subtitle            VARCHAR(240),
    view_all_href       VARCHAR(240),
    layout_mode         VARCHAR(24) NOT NULL DEFAULT 'CAROUSEL' CHECK (layout_mode IN ('CAROUSEL','GRID')),
    display_order       SMALLINT NOT NULL DEFAULT 0,
    is_active           BOOLEAN NOT NULL DEFAULT TRUE,
    updated_by_staff_id UUID REFERENCES staff_users(id),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE homepage_section_items (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    section_id          UUID NOT NULL REFERENCES homepage_sections(id) ON DELETE CASCADE,
    product_id          UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    pin_order           SMALLINT NOT NULL DEFAULT 0,
    is_featured_badge   BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE (section_id, product_id)
);

-- ----------------------------------------------------------------------------
-- DOMAIN 4: LIVE MULTI-NODE INVENTORY, EXCEL STAGING & ORPHAN MEDIA REGISTRY
-- ----------------------------------------------------------------------------

CREATE TABLE fulfillment_nodes (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    node_code           VARCHAR(32) UNIQUE NOT NULL,            -- e.g. 'WH-JAI-01','ST-JAI-C_SCHEME'
    node_type           VARCHAR(24) NOT NULL CHECK (node_type IN ('CENTRAL_WH','REGIONAL_3PL','RETAIL_STORE')),
    name                VARCHAR(120) NOT NULL,
    gstin               CHAR(15) NOT NULL,
    state_code          CHAR(2) NOT NULL,
    pincode             CHAR(6) NOT NULL,
    lat                 NUMERIC(9,6),
    lng                 NUMERIC(9,6),
    sfs_enabled         BOOLEAN NOT NULL DEFAULT FALSE,
    bopis_enabled       BOOLEAN NOT NULL DEFAULT FALSE,
    alteration_enabled  BOOLEAN NOT NULL DEFAULT FALSE,
    safety_stock_buffer SMALLINT NOT NULL DEFAULT 1,
    daily_dispatch_cap  INTEGER NOT NULL DEFAULT 500,
    is_active           BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE inventory_levels (
    variant_id          UUID NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
    node_id             UUID NOT NULL REFERENCES fulfillment_nodes(id) ON DELETE CASCADE,
    on_hand_qty         INTEGER NOT NULL DEFAULT 0 CHECK (on_hand_qty >= 0),
    reserved_qty        INTEGER NOT NULL DEFAULT 0 CHECK (reserved_qty >= 0),
    damaged_qty         INTEGER NOT NULL DEFAULT 0 CHECK (damaged_qty >= 0),
    available_qty       INTEGER GENERATED ALWAYS AS (GREATEST(on_hand_qty - reserved_qty - damaged_qty, 0)) STORED,
    version             INTEGER NOT NULL DEFAULT 1,             -- Optimistic lock for concurrent employee edits
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (variant_id, node_id),
    CHECK (on_hand_qty >= reserved_qty + damaged_qty)
);

CREATE TABLE inventory_reservations (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    checkout_session_id UUID NOT NULL,
    variant_id          UUID NOT NULL REFERENCES product_variants(id),
    node_id             UUID NOT NULL REFERENCES fulfillment_nodes(id),
    qty                 INTEGER NOT NULL CHECK (qty > 0),
    status              VARCHAR(20) NOT NULL CHECK (status IN ('HELD','COMMITTED','RELEASED','EXPIRED')),
    expires_at          TIMESTAMPTZ NOT NULL,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_inv_res_active ON inventory_reservations (expires_at) WHERE status = 'HELD';

CREATE TABLE excel_import_jobs (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    uploaded_by             UUID NOT NULL REFERENCES staff_users(id),
    approved_by_owner_id    UUID REFERENCES staff_users(id),
    source_filename         VARCHAR(240) NOT NULL,
    s3_file_key             TEXT NOT NULL,
    image_zip_s3_key        TEXT,
    mode                    VARCHAR(16) NOT NULL CHECK (mode IN ('DRY_RUN','COMMIT')),
    status                  VARCHAR(28) NOT NULL CHECK (status IN (
        'QUEUED','VALIDATING','IMPORTING','PENDING_OWNER_APPROVAL','COMPLETED','COMPLETED_WITH_ERRORS','FAILED'
    )),
    total_rows              INTEGER NOT NULL DEFAULT 0,
    succeeded_rows          INTEGER NOT NULL DEFAULT 0,
    failed_rows             INTEGER NOT NULL DEFAULT 0,
    gst_cliff_warnings      INTEGER NOT NULL DEFAULT 0,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at            TIMESTAMPTZ
);

CREATE TABLE excel_import_row_errors (
    id                  BIGSERIAL PRIMARY KEY,
    job_id              UUID NOT NULL REFERENCES excel_import_jobs(id) ON DELETE CASCADE,
    sheet_name          VARCHAR(48) NOT NULL,
    row_number          INTEGER NOT NULL,
    sku_or_style_code   VARCHAR(64),
    severity            VARCHAR(16) NOT NULL CHECK (severity IN ('ERROR','WARNING')),
    error_message       TEXT NOT NULL
);

CREATE TABLE media_staging_assets (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    import_job_id       UUID REFERENCES excel_import_jobs(id) ON DELETE SET NULL,
    uploaded_by         UUID NOT NULL REFERENCES staff_users(id),
    original_filename   VARCHAR(240) NOT NULL,
    s3_object_key       TEXT NOT NULL,
    content_md5         VARCHAR(64) NOT NULL,
    width_px            INTEGER,
    height_px           INTEGER,
    parsed_style_code   VARCHAR(48),
    parsed_color_code   VARCHAR(32),
    matched_product_id  UUID REFERENCES products(id) ON DELETE SET NULL,
    match_status        VARCHAR(20) NOT NULL DEFAULT 'UNMATCHED'
                        CHECK (match_status IN ('UNMATCHED','AUTO_MATCHED','MANUALLY_BOUND','PUBLISHED','REJECTED')),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_media_staging_unmatched ON media_staging_assets (match_status) WHERE match_status = 'UNMATCHED';

CREATE TABLE pincode_serviceability (
    pincode                 CHAR(6) PRIMARY KEY,
    city                    VARCHAR(96) NOT NULL,
    state_name              VARCHAR(64) NOT NULL,
    state_code              CHAR(2) NOT NULL,
    city_tier               SMALLINT NOT NULL CHECK (city_tier BETWEEN 1 AND 4),
    prepaid_serviceable     BOOLEAN NOT NULL DEFAULT TRUE,
    cod_serviceable         BOOLEAN NOT NULL DEFAULT TRUE,
    reverse_qc_available    BOOLEAN NOT NULL DEFAULT TRUE,
    hand_in_hand_exchange   BOOLEAN NOT NULL DEFAULT FALSE,
    edd_days_min            SMALLINT NOT NULL DEFAULT 2,
    edd_days_max            SMALLINT NOT NULL DEFAULT 5,
    historical_rto_bps      INTEGER NOT NULL DEFAULT 1500,
    preferred_forward_3pl   VARCHAR(32) NOT NULL DEFAULT 'DELHIVERY',
    preferred_reverse_3pl   VARCHAR(32) NOT NULL DEFAULT 'SHADOWFAX',
    synced_at               TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- DOMAIN 5: WISHLIST, CARTS, COUPONS, ORDERS, GST 2.0 INVOICES & CREDIT NOTES
-- ----------------------------------------------------------------------------

CREATE TABLE wishlist_items (
    customer_id         UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    product_id          UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    preferred_variant_id UUID REFERENCES product_variants(id),
    added_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (customer_id, product_id)
);

CREATE TABLE coupons (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code                    VARCHAR(40) UNIQUE NOT NULL,        -- e.g. 'NORETURN5', 'WELCOME10'
    discount_type           VARCHAR(16) NOT NULL CHECK (discount_type IN ('PERCENT','FLAT_MINOR')),
    discount_value          INTEGER NOT NULL CHECK (discount_value > 0),
    min_cart_minor          BIGINT NOT NULL DEFAULT 0,
    max_discount_minor      BIGINT,
    waives_return_rights    BOOLEAN NOT NULL DEFAULT FALSE,     -- TRUE for clearance codes like NORETURN5
    is_active               BOOLEAN NOT NULL DEFAULT TRUE,
    valid_from              TIMESTAMPTZ NOT NULL DEFAULT now(),
    valid_until             TIMESTAMPTZ
);

CREATE TABLE carts (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id         UUID REFERENCES customers(id) ON DELETE SET NULL,
    guest_session_id    VARCHAR(64) UNIQUE,
    currency_code       CHAR(3) NOT NULL DEFAULT 'INR',
    applied_coupon_code VARCHAR(40),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (customer_id IS NOT NULL OR guest_session_id IS NOT NULL)
);

CREATE TABLE cart_items (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cart_id             UUID NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
    variant_id          UUID NOT NULL REFERENCES product_variants(id),
    qty                 INTEGER NOT NULL CHECK (qty > 0),
    added_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (cart_id, variant_id)
);

CREATE TABLE orders (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_number            VARCHAR(32) UNIQUE NOT NULL,        -- e.g. 'PNC-2612-004821'
    customer_id             UUID NOT NULL REFERENCES customers(id),
    sales_channel           VARCHAR(24) NOT NULL CHECK (sales_channel IN ('WEB','WHATSAPP','POS','MARKETPLACE')),
    market_code             CHAR(2) NOT NULL DEFAULT 'IN',
    currency_code           CHAR(3) NOT NULL DEFAULT 'INR',
    fx_rate_to_inr          NUMERIC(12,6) NOT NULL DEFAULT 1.000000,
    is_export               BOOLEAN NOT NULL DEFAULT FALSE,
    incoterm                VARCHAR(12) NOT NULL DEFAULT 'DOMESTIC' CHECK (incoterm IN ('DOMESTIC','DDP','DAP')),
    shipping_address_json   JSONB NOT NULL,
    billing_address_json    JSONB NOT NULL,
    buyer_gstin             CHAR(15),
    place_of_supply_code    CHAR(2),                            -- 2-digit GST state code or '96' Export
    subtotal_minor          BIGINT NOT NULL,
    discount_minor          BIGINT NOT NULL DEFAULT 0,
    shipping_fee_minor      BIGINT NOT NULL DEFAULT 0,
    duties_taxes_ddp_minor  BIGINT NOT NULL DEFAULT 0,
    grand_total_minor       BIGINT NOT NULL,
    payment_mode            VARCHAR(24) NOT NULL CHECK (payment_mode IN ('PREPAID','COD','PARTIAL_COD','GIFT_VOUCHER','SPLIT')),
    prepaid_paid_minor      BIGINT NOT NULL DEFAULT 0,
    cod_collectible_minor   BIGINT NOT NULL DEFAULT 0,
    voucher_redeemed_minor  BIGINT NOT NULL DEFAULT 0,
    store_credit_used_minor BIGINT NOT NULL DEFAULT 0,
    rto_risk_score          SMALLINT CHECK (rto_risk_score BETWEEN 0 AND 100),
    rto_risk_band           VARCHAR(12) CHECK (rto_risk_band IN ('LOW','MEDIUM','HIGH')),
    cod_confirmed_via       VARCHAR(24),
    applied_coupon_code     VARCHAR(40),
    return_waived_by_promo  BOOLEAN NOT NULL DEFAULT FALSE,
    order_status            VARCHAR(32) NOT NULL,
    placed_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_orders_customer_placed ON orders (customer_id, placed_at DESC);

CREATE TABLE order_items (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id                UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    variant_id              UUID NOT NULL REFERENCES product_variants(id),
    allocated_node_id       UUID REFERENCES fulfillment_nodes(id),
    sku_snapshot            VARCHAR(64) NOT NULL,
    title_snapshot          VARCHAR(240) NOT NULL,
    size_snapshot           VARCHAR(16) NOT NULL,
    hsn_code_snapshot       CHAR(8) NOT NULL,
    qty                     INTEGER NOT NULL CHECK (qty > 0),
    unit_mrp_paise          BIGINT NOT NULL,
    unit_discount_paise     BIGINT NOT NULL DEFAULT 0,
    unit_sale_incl_paise    BIGINT NOT NULL,
    unit_taxable_paise      BIGINT NOT NULL,
    gst_rate_bps            INTEGER NOT NULL CHECK (gst_rate_bps IN (0, 500, 1800)),
    cgst_paise              BIGINT NOT NULL DEFAULT 0,
    sgst_paise              BIGINT NOT NULL DEFAULT 0,
    igst_paise              BIGINT NOT NULL DEFAULT 0,
    item_status             VARCHAR(32) NOT NULL,
    delivered_at            TIMESTAMPTZ,
    return_window_ends_at   TIMESTAMPTZ
);

CREATE TABLE gst_invoices (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_number      VARCHAR(32) UNIQUE NOT NULL,
    order_id            UUID NOT NULL REFERENCES orders(id),
    seller_node_id      UUID NOT NULL REFERENCES fulfillment_nodes(id),
    seller_gstin        CHAR(15) NOT NULL,
    invoice_type        VARCHAR(24) NOT NULL CHECK (invoice_type IN ('B2C_DOMESTIC','B2B_DOMESTIC','EXPORT_LUT','EXPORT_IGST')),
    financial_year      CHAR(7) NOT NULL,
    total_taxable_paise BIGINT NOT NULL,
    total_cgst_paise    BIGINT NOT NULL DEFAULT 0,
    total_sgst_paise    BIGINT NOT NULL DEFAULT 0,
    total_igst_paise    BIGINT NOT NULL DEFAULT 0,
    invoice_total_paise BIGINT NOT NULL,
    irn                 CHAR(64),
    irn_ack_no          VARCHAR(32),
    lut_arn             VARCHAR(64),
    csb_v_number        VARCHAR(48),
    export_port_code    VARCHAR(12),
    efira_reference     VARCHAR(64),
    pdf_s3_key          TEXT NOT NULL,
    issued_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE gst_credit_notes (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    credit_note_number      VARCHAR(32) UNIQUE NOT NULL,
    original_invoice_id     UUID NOT NULL REFERENCES gst_invoices(id),
    return_request_id       UUID,
    reason                  VARCHAR(32) NOT NULL CHECK (reason IN ('SALES_RETURN','RTO_POST_DISPATCH','POST_SALE_DEFECT')),
    credit_taxable_paise    BIGINT NOT NULL,
    credit_cgst_paise       BIGINT NOT NULL DEFAULT 0,
    credit_sgst_paise       BIGINT NOT NULL DEFAULT 0,
    credit_igst_paise       BIGINT NOT NULL DEFAULT 0,
    section34_cutoff_date   DATE NOT NULL,
    irn                     CHAR(64),
    pdf_s3_key              TEXT NOT NULL,
    issued_at               TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- DOMAIN 6: PAYMENTS, CLOSED-LOOP GIFT VOUCHERS, STORE CREDIT & REFUNDS
-- ----------------------------------------------------------------------------

CREATE TABLE stored_value_instruments (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    instrument_type     VARCHAR(24) NOT NULL CHECK (instrument_type IN ('GIFT_VOUCHER','REFUND_STORE_CREDIT','LOYALTY_WALLET')),
    code_hash           CHAR(64) UNIQUE,
    customer_id         UUID REFERENCES customers(id),
    distribution_model  VARCHAR(24) CHECK (distribution_model IN ('DIRECT_D2C','P2P_DISTRIBUTOR','AGENT_COMMISSION')),
    initial_value_paise BIGINT NOT NULL CHECK (initial_value_paise >= 0),
    balance_paise       BIGINT NOT NULL CHECK (balance_paise >= 0),
    expires_at          TIMESTAMPTZ,
    is_cash_redeemable  BOOLEAN NOT NULL DEFAULT FALSE CHECK (is_cash_redeemable = FALSE),
    status              VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','REDEEMED','EXPIRED_BREAKAGE','FROZEN')),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE stored_value_ledger (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    instrument_id       UUID NOT NULL REFERENCES stored_value_instruments(id),
    order_id            UUID REFERENCES orders(id),
    entry_type          VARCHAR(24) NOT NULL CHECK (entry_type IN ('ISSUE','REDEEM','REFUND_CREDIT','REVERSAL','BREAKAGE_RECOGNITION')),
    delta_paise         BIGINT NOT NULL,
    balance_after_paise BIGINT NOT NULL CHECK (balance_after_paise >= 0),
    idempotency_key     VARCHAR(80) UNIQUE NOT NULL,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE payment_transactions (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id            UUID NOT NULL REFERENCES orders(id),
    gateway             VARCHAR(24) NOT NULL,                   -- 'RAZORPAY','CASHFREE','PAYU','HYPERSWITCH'
    pg_order_id         VARCHAR(96),
    pg_payment_id       VARCHAR(96) UNIQUE,
    instrument_method   VARCHAR(32) NOT NULL,                   -- 'UPI_INTENT','RUPAY_CC_UPI','CARD_TOKEN','NETBANKING','EMI','APPLE_PAY'
    amount_minor        BIGINT NOT NULL,
    currency_code       CHAR(3) NOT NULL DEFAULT 'INR',
    mdr_fee_paise       BIGINT DEFAULT 0,
    mdr_gst_paise       BIGINT DEFAULT 0,
    status              VARCHAR(24) NOT NULL CHECK (status IN ('CREATED','AUTHORIZED','CAPTURED','FAILED','REFUNDED')),
    raw_webhook_json    JSONB,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- DOMAIN 7: LOGISTICS, EMPLOYEE CROSS-PURCHASE RETURN VALIDATION & PAYOUTS
-- ----------------------------------------------------------------------------

CREATE TABLE shipments (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id                UUID NOT NULL REFERENCES orders(id),
    direction               VARCHAR(16) NOT NULL CHECK (direction IN ('FORWARD','REVERSE','EXCHANGE_PAIR')),
    carrier_code            VARCHAR(32) NOT NULL,               -- 'DELHIVERY','SHADOWFAX','BLUEDART','DHL_CSBV'
    awb_number              VARCHAR(64) UNIQUE NOT NULL,
    cod_amount_paise        BIGINT NOT NULL DEFAULT 0,
    cod_remitted_at         TIMESTAMPTZ,
    cod_remittance_utr      VARCHAR(64),
    packing_proof_s3_key    TEXT,
    shipment_status         VARCHAR(32) NOT NULL,
    ndr_history_json        JSONB NOT NULL DEFAULT '[]'::jsonb,
    doorstep_qc_status      VARCHAR(24),
    doorstep_qc_checks_json JSONB,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE return_requests (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id                UUID NOT NULL REFERENCES orders(id),
    order_item_id           UUID NOT NULL REFERENCES order_items(id),
    customer_id             UUID NOT NULL REFERENCES customers(id),
    request_type            VARCHAR(24) NOT NULL CHECK (request_type IN ('SIZE_EXCHANGE','REFUND_SOURCE','REFUND_COD_PAYOUT','INSTANT_STORE_CREDIT')),
    reason_code             VARCHAR(32) NOT NULL,
    customer_note           TEXT,
    exchange_variant_id     UUID REFERENCES product_variants(id),
    eligibility_validated   BOOLEAN NOT NULL DEFAULT TRUE,
    tc_document_id          UUID NOT NULL REFERENCES terms_documents(id),
    tc_accepted_at          TIMESTAMPTZ NOT NULL,
    proof_photo_keys        TEXT[] NOT NULL DEFAULT '{}',
    reverse_shipment_id     UUID REFERENCES shipments(id),
    rma_status              VARCHAR(32) NOT NULL CHECK (rma_status IN (
        'PENDING_EMPLOYEE_REVIEW','NEEDS_MORE_PROOF','APPROVED_PICKUP_SCHEDULED',
        'QC_PASSED','EXCHANGE_DISPATCHED','REFUND_SETTLED','REJECTED'
    )),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_rma_customer_created ON return_requests (customer_id, created_at DESC);

ALTER TABLE gst_credit_notes
    ADD CONSTRAINT fk_cn_return_request
    FOREIGN KEY (return_request_id) REFERENCES return_requests(id);

CREATE TABLE return_validation_reviews (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    return_request_id           UUID NOT NULL REFERENCES return_requests(id) ON DELETE CASCADE,
    reviewer_staff_id           UUID NOT NULL REFERENCES staff_users(id),
    snapshot_total_orders       INTEGER NOT NULL,
    snapshot_total_spend_paise  BIGINT NOT NULL,
    snapshot_prior_returns_cnt  INTEGER NOT NULL,
    snapshot_90d_return_rate_pct NUMERIC(5,1) NOT NULL DEFAULT 0,
    snapshot_30d_returns_cnt    INTEGER NOT NULL DEFAULT 0,
    snapshot_prior_rejected_cnt INTEGER NOT NULL,
    snapshot_rto_cnt            INTEGER NOT NULL,
    risk_tier_at_review         VARCHAR(12) NOT NULL CHECK (risk_tier_at_review IN ('LOW','MEDIUM','HIGH')),
    proof_quality_verdict       VARCHAR(24) NOT NULL CHECK (proof_quality_verdict IN ('VALID','INSUFFICIENT','SUSPECTED_WARDROBING','SUSPECTED_SWAP')),
    decision                    VARCHAR(24) NOT NULL CHECK (decision IN ('APPROVED','REQUEST_MORE_PROOF','REJECTED','ESCALATED_TO_OWNER')),
    review_notes                TEXT NOT NULL,
    customer_notified_msg_id    UUID,
    reviewed_at                 TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Real-time cross-purchase risk dossier powering Employee Return Validation via account_id
CREATE VIEW customer_purchase_risk_summary AS
SELECT
    c.id AS customer_id,
    c.account_code,
    c.rto_count_lifetime,
    COUNT(DISTINCT o.id) FILTER (WHERE o.order_status NOT IN ('CANCELLED','PAYMENT_FAILED')) AS total_valid_orders,
    COALESCE(SUM(o.grand_total_minor) FILTER (WHERE o.order_status = 'DELIVERED' AND o.currency_code = 'INR'), 0) AS total_delivered_spend_paise,
    COUNT(DISTINCT r.id) AS total_return_requests,
    COUNT(DISTINCT r.id) FILTER (WHERE r.created_at >= now() - INTERVAL '30 days') AS returns_last_30d,
    COUNT(DISTINCT r.id) FILTER (WHERE r.rma_status = 'REJECTED') AS total_rejected_returns,
    CASE
        WHEN COUNT(DISTINCT o.id) FILTER (WHERE o.order_status = 'DELIVERED' AND o.placed_at >= now() - INTERVAL '90 days') = 0 THEN 0
        ELSE ROUND(
            (COUNT(DISTINCT r.id) FILTER (WHERE r.created_at >= now() - INTERVAL '90 days')::numeric /
             COUNT(DISTINCT o.id) FILTER (WHERE o.order_status = 'DELIVERED' AND o.placed_at >= now() - INTERVAL '90 days')) * 100, 1
        )
    END AS return_rate_90d_pct,
    CASE
        WHEN COUNT(DISTINCT o.id) FILTER (WHERE o.order_status = 'DELIVERED') = 0 THEN 0
        ELSE ROUND(
            (COUNT(DISTINCT r.id)::numeric / COUNT(DISTINCT o.id) FILTER (WHERE o.order_status = 'DELIVERED')) * 100, 1
        )
    END AS lifetime_return_rate_pct
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id
LEFT JOIN return_requests r ON r.customer_id = c.id
GROUP BY c.id, c.account_code, c.rto_count_lifetime;

CREATE TABLE refund_payouts (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    return_request_id       UUID REFERENCES return_requests(id),
    order_id                UUID NOT NULL REFERENCES orders(id),
    refund_rail             VARCHAR(24) NOT NULL CHECK (refund_rail IN ('PG_SOURCE_INSTANT','RAZORPAYX_LINK','CASHFREE_CASHGRAM','STORE_CREDIT')),
    amount_minor            BIGINT NOT NULL,
    payout_link_url         TEXT,
    beneficiary_check_mode  VARCHAR(24),
    utr_or_arn              VARCHAR(64),
    status                  VARCHAR(24) NOT NULL CHECK (status IN ('INITIATED','LINK_SENT','PROCESSING','SETTLED','FAILED')),
    initiated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    settled_at              TIMESTAMPTZ
);

-- ----------------------------------------------------------------------------
-- DOMAIN 8: PARTITIONED PRODUCT ENGAGEMENT ANALYTICS & QR CAMPAIGNS
-- ----------------------------------------------------------------------------

CREATE TABLE product_engagement_events (
    id              BIGSERIAL,
    product_id      UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    session_id      UUID NOT NULL,
    customer_id     UUID REFERENCES customers(id),
    event_type      VARCHAR(24) NOT NULL CHECK (event_type IN (
        'PDP_DWELL','CARD_CLICK','ZOOM_CLICK','VIDEO_PLAY','SIZE_GUIDE_CLICK','SHARE_CLICK','WISHLIST_CLICK','ATC_CLICK'
    )),
    active_dwell_ms INTEGER CHECK (active_dwell_ms >= 0),
    share_channel   VARCHAR(24),
    referrer_source VARCHAR(48),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (id, created_at)
) PARTITION BY RANGE (created_at);

-- Default fallback partition (pg_partman manages monthly partitions in production)
CREATE TABLE product_engagement_events_default PARTITION OF product_engagement_events DEFAULT;

CREATE TABLE product_engagement_daily (
    product_id              UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    metric_date             DATE NOT NULL,
    pdp_views               INTEGER NOT NULL DEFAULT 0,
    total_active_dwell_sec  BIGINT NOT NULL DEFAULT 0,
    avg_active_dwell_sec    NUMERIC(8,2) GENERATED ALWAYS AS (
        CASE WHEN pdp_views > 0 THEN ROUND((total_active_dwell_sec::numeric / pdp_views), 2) ELSE 0 END
    ) STORED,
    card_clicks             INTEGER NOT NULL DEFAULT 0,
    zoom_clicks             INTEGER NOT NULL DEFAULT 0,
    share_clicks            INTEGER NOT NULL DEFAULT 0,
    atc_clicks              INTEGER NOT NULL DEFAULT 0,
    orders_completed        INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (product_id, metric_date)
);

CREATE TABLE qr_campaigns (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    short_code      VARCHAR(24) UNIQUE NOT NULL,
    campaign_name   VARCHAR(120) NOT NULL,
    batch_tag       VARCHAR(64),
    target_path     VARCHAR(180) NOT NULL DEFAULT '/about-us',
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE qr_scan_events (
    id              BIGSERIAL PRIMARY KEY,
    qr_campaign_id  UUID NOT NULL REFERENCES qr_campaigns(id),
    city_geo        VARCHAR(96),
    device_type     VARCHAR(24),
    scanned_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- DOMAIN 9: HYBRID CUSTOMER CARE (ZAPIER + AI), OUTBOUND MESSAGES & OUTBOX
-- ----------------------------------------------------------------------------

CREATE TABLE support_preset_flows (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    preset_key          VARCHAR(48) UNIQUE NOT NULL,
    label_en            VARCHAR(120) NOT NULL,
    label_hi            VARCHAR(120),
    automation_engine   VARCHAR(16) NOT NULL DEFAULT 'ZAPIER' CHECK (automation_engine IN ('ZAPIER','N8N','NATIVE')),
    webhook_url_enc     TEXT NOT NULL,
    display_order       SMALLINT NOT NULL DEFAULT 0,
    is_active           BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE support_conversations (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id         UUID REFERENCES customers(id),
    channel             VARCHAR(20) NOT NULL CHECK (channel IN ('WEB_WIDGET','WHATSAPP')),
    handled_by          VARCHAR(20) NOT NULL CHECK (handled_by IN ('ZAPIER_PRESET','AI_AGENT','HUMAN_EMPLOYEE')),
    assigned_staff_id   UUID REFERENCES staff_users(id),
    status              VARCHAR(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','ESCALATED','RESOLVED')),
    ai_tool_audit_json  JSONB NOT NULL DEFAULT '[]'::jsonb,
    transcript_json     JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE outbound_message_logs (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id             UUID REFERENCES customers(id),
    recipient_contact       VARCHAR(160) NOT NULL,
    channel                 VARCHAR(16) NOT NULL CHECK (channel IN ('WHATSAPP','SMS_DLT','EMAIL')),
    category                VARCHAR(20) NOT NULL CHECK (category IN ('UTILITY','AUTH','SERVICE','MARKETING')),
    template_key            VARCHAR(64) NOT NULL,
    dlt_template_id         VARCHAR(32),
    trigger_source          VARCHAR(32) NOT NULL CHECK (trigger_source IN ('ADMIN_CLICK_BUTTON','ZAPIER_PRESET','SYSTEM_OUTBOX')),
    triggered_by_staff_id   UUID REFERENCES staff_users(id),
    entity_ref_type         VARCHAR(32),
    entity_ref_id           UUID,
    provider_msg_id         VARCHAR(128),
    delivery_status         VARCHAR(24) NOT NULL DEFAULT 'QUEUED',
    estimated_cost_paise    INTEGER DEFAULT 0,
    idempotency_key         VARCHAR(80) UNIQUE NOT NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE domain_outbox_events (
    id              BIGSERIAL PRIMARY KEY,
    aggregate_type  VARCHAR(48) NOT NULL,
    aggregate_id    UUID NOT NULL,
    event_type      VARCHAR(64) NOT NULL,
    payload         JSONB NOT NULL,
    published_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_outbox_pending ON domain_outbox_events (id) WHERE published_at IS NULL;
