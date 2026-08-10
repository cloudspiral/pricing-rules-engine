"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { findDealSuggestions } from "@/lib/deal-finder";
import {
  buildCustomPromotion,
  INITIAL_BUILDER,
  type PromotionBuilderState,
} from "@/lib/promotion-builder";
import {
  CATALOG,
  makeTests,
  PROMOS,
  PROMO_TYPES,
  priceCart,
  type InvariantResult,
  type PricingStrategy,
  type Promotion,
  type PromotionKind,
} from "@/lib/pricing-engine";

const INITIAL_QUANTITIES: Record<string, number> = {
  tee: 3,
  hoodie: 1,
  cap: 1,
  mug: 4,
};
const GLYPHS: Record<string, string> = {
  tee: "👕",
  hoodie: "🧥",
  cap: "🧢",
  socks: "🧦",
  mug: "☕",
  candle: "🕯",
  poster: "🖼",
  matches: "🔥",
  sticker: "✷",
  tote: "👜",
};
const MODES: Array<{ id: PricingStrategy; label: string; description: string }> = [
  {
    id: "optimal",
    label: "Best combo",
    description: "Enforces max-one groups and chooses the lowest valid shopper total.",
  },
  {
    id: "greedy",
    label: "Priority",
    description: "Enforces max-one groups using deterministic promotion priority.",
  },
  {
    id: "stack-all",
    label: "Stack all baseline",
    description: "Hypothetical comparison: applies every active promotion and ignores exclusivity.",
  },
];

type SortKey = "name" | "kind" | "group" | "prio" | "gate";

type TheaterTest =
  | ({ running: true; name: string })
  | (InvariantResult & { running?: false });

const money = (cents: number) => `$${(Math.abs(cents) / 100).toFixed(2)}`;
const wait = (milliseconds: number) =>
  new Promise<void>((resolve) => window.setTimeout(resolve, milliseconds));
const subscribeToHydration = () => () => undefined;
const getClientHydrationSnapshot = () => true;
const getServerHydrationSnapshot = () => false;

interface FormFieldProps {
  label: string;
  children: ReactNode;
  wide?: boolean;
}

function FormField({ label, children, wide = false }: FormFieldProps) {
  return (
    <label className={`builder-field${wide ? " builder-field-wide" : ""}`}>
      <span>{label}</span>
      {children}
    </label>
  );
}

export default function Home() {
  const [quantities, setQuantities] = useState<Record<string, number>>(INITIAL_QUANTITIES);
  const [disabledPromos, setDisabledPromos] = useState<Record<string, boolean>>({});
  const [member, setMember] = useState(false);
  const [mode, setMode] = useState<PricingStrategy>("stack-all");
  const [coupons, setCoupons] = useState<string[]>([]);
  const [couponInput, setCouponInput] = useState("");
  const [couponError, setCouponError] = useState("");
  const [customPromos, setCustomPromos] = useState<Promotion[]>([]);
  const [nextCustomId, setNextCustomId] = useState(1);
  const [adminOpen, setAdminOpen] = useState(false);
  const [whyOpen, setWhyOpen] = useState(true);
  const [tests, setTests] = useState<TheaterTest[]>([]);
  const [testsRunning, setTestsRunning] = useState(false);
  const [theaterOpen, setTheaterOpen] = useState(false);
  const [builder, setBuilder] = useState<PromotionBuilderState>(INITIAL_BUILDER);
  const [sort, setSort] = useState<{ key: SortKey | null; direction: 1 | -1 }>({
    key: null,
    direction: 1,
  });
  const hydrated = useSyncExternalStore(
    subscribeToHydration,
    getClientHydrationSnapshot,
    getServerHydrationSnapshot,
  );
  const dialogRef = useRef<HTMLDivElement>(null);
  const theaterTimerRef = useRef<number | null>(null);

  const allPromos = useMemo(
    () => [...PROMOS, ...customPromos],
    [customPromos],
  );
  const cart = useMemo(
    () => CATALOG
      .filter((item) => (quantities[item.id] || 0) > 0)
      .map((item) => ({ itemId: item.id, qty: quantities[item.id] })),
    [quantities],
  );
  const activeIds = useMemo(
    () => allPromos
      .filter((promotion) =>
        promotion.code
          ? coupons.includes(promotion.code)
          : !disabledPromos[promotion.id],
      )
      .map((promotion) => promotion.id),
    [allPromos, coupons, disabledPromos],
  );
  const pricing = useMemo(
    () => priceCart({
      cart,
      member,
      shippingCents: 800,
      activeIds,
      promos: allPromos,
      strategy: mode,
    }),
    [activeIds, allPromos, cart, member, mode],
  );
  const suggestions = useMemo(
    () => findDealSuggestions({
      catalog: CATALOG,
      quantities,
      member,
      shippingCents: 800,
      activeIds,
      promos: allPromos,
      current: pricing,
    }),
    [activeIds, allPromos, member, pricing, quantities],
  );

  const updateQuantity = useCallback((itemId: string, delta: number) => {
    setQuantities((current) => ({
      ...current,
      [itemId]: Math.max(0, (current[itemId] || 0) + delta),
    }));
  }, []);

  const closeAdmin = useCallback(() => setAdminOpen(false), []);

  useEffect(() => {
    if (!adminOpen) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.requestAnimationFrame(() => dialog?.focus());

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeAdmin();
        return;
      }
      if (event.key !== "Tab" || !dialog) return;
      const focusable = [...dialog.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )].filter((element) => !element.hidden && element.offsetParent !== null);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = originalOverflow;
      previousFocus?.focus();
    };
  }, [adminOpen, closeAdmin]);

  useEffect(() => () => {
    if (theaterTimerRef.current !== null) window.clearInterval(theaterTimerRef.current);
  }, []);

  const applyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    const promotion = PROMOS.find((candidate) => candidate.code === code);
    if (!promotion) {
      setCouponError(`“${code}” isn’t a valid code`);
      return;
    }
    if (coupons.includes(code)) {
      setCouponError(`${code} already applied`);
      setCouponInput("");
      return;
    }
    setCoupons((current) => [...current, code]);
    setCouponInput("");
    setCouponError("");
  };

  const togglePromotion = (promotion: Promotion) => {
    if (promotion.code) {
      setCoupons((current) => current.filter((code) => code !== promotion.code));
      return;
    }
    setDisabledPromos((current) => ({
      ...current,
      [promotion.id]: !current[promotion.id],
    }));
  };

  const runSuite = async () => {
    if (testsRunning) return;
    const suite = makeTests();
    const savedQuantities = { ...quantities };
    const savedMember = member;
    setTests([]);
    setTestsRunning(true);
    setTheaterOpen(true);
    setAdminOpen(false);
    theaterTimerRef.current = window.setInterval(() => {
      const randomCart: Record<string, number> = {};
      for (const item of CATALOG) {
        if (Math.random() < 0.55) randomCart[item.id] = 1 + Math.floor(Math.random() * 6);
      }
      setQuantities(randomCart);
      setMember(Math.random() < 0.5);
    }, 140);

    for (const invariant of suite) {
      setTests((current) => [...current, { name: invariant.name, running: true }]);
      await wait(180);
      const startedAt = performance.now();
      let result: InvariantResult;
      try {
        result = {
          name: invariant.name,
          pass: true,
          detail: invariant.fn() || "ok",
          ms: Number((performance.now() - startedAt).toFixed(1)),
        };
      } catch (error) {
        result = {
          name: invariant.name,
          pass: false,
          detail: error instanceof Error ? error.message : String(error),
          ms: Number((performance.now() - startedAt).toFixed(1)),
        };
      }
      setTests((current) => [...current.slice(0, -1), result]);
      await wait(220);
    }

    if (theaterTimerRef.current !== null) {
      window.clearInterval(theaterTimerRef.current);
      theaterTimerRef.current = null;
    }
    setQuantities(savedQuantities);
    setMember(savedMember);
    setTestsRunning(false);
  };

  const testPassCount = tests.filter((test) => !test.running && test.pass).length;
  const currentTest = tests.find((test) => test.running);
  const allTestsPassed = tests.length > 0
    && tests.every((test) => !test.running && test.pass);
  const activePromo = (promotion: Promotion) =>
    promotion.code
      ? coupons.includes(promotion.code)
      : !disabledPromos[promotion.id];
  const toggleablePromos = allPromos.filter(
    (promotion) => !promotion.code || coupons.includes(promotion.code),
  );
  const groupIds = [...new Set(
    toggleablePromos
      .map((promotion) => promotion.group)
      .filter((group): group is string => Boolean(group)),
  )].sort();
  const customPreview = buildCustomPromotion(builder, CATALOG, nextCustomId);

  const setBuilderField = <Key extends keyof PromotionBuilderState>(
    key: Key,
    value: PromotionBuilderState[Key],
  ) => setBuilder((current) => ({ ...current, [key]: value }));

  const itemOptions = CATALOG.map((item) => (
    <option key={item.id} value={item.id}>{item.name}</option>
  ));
  const numberInput = (
    label: string,
    key: keyof Pick<PromotionBuilderState, "buy" | "get" | "pct" | "threshold" | "amount" | "bundlePrice" | "minQty">,
  ) => (
    <FormField label={label}>
      <input
        type="number"
        min="0"
        value={builder[key]}
        onChange={(event) => setBuilderField(key, event.target.value)}
      />
    </FormField>
  );

  const builderFields = (() => {
    switch (builder.type) {
      case "buyXGetY":
        return <>
          <FormField label="Item"><select value={builder.itemId} onChange={(event) => setBuilderField("itemId", event.target.value)}>{itemOptions}</select></FormField>
          {numberInput("Buy", "buy")}
          {numberInput("Get free", "get")}
        </>;
      case "bundlePrice":
        return <>
          <FormField label="Item A"><select value={builder.itemId} onChange={(event) => setBuilderField("itemId", event.target.value)}>{itemOptions}</select></FormField>
          <FormField label="Item B"><select value={builder.itemB} onChange={(event) => setBuilderField("itemB", event.target.value)}>{itemOptions}</select></FormField>
          {numberInput("Bundle $", "bundlePrice")}
        </>;
      case "volumeTier":
        return <>
          <FormField label="Item"><select value={builder.itemId} onChange={(event) => setBuilderField("itemId", event.target.value)}>{itemOptions}</select></FormField>
          {numberInput("Min qty", "minQty")}
          {numberInput("% off", "pct")}
        </>;
      case "giftWithPurchase":
        return <>
          {numberInput("Order over $", "threshold")}
          <FormField label="Free item"><select value={builder.itemId} onChange={(event) => setBuilderField("itemId", event.target.value)}>{itemOptions}</select></FormField>
        </>;
      case "percentOffItems":
        return <>
          <FormField label="Applies to" wide>
            <select value={builder.target} onChange={(event) => setBuilderField("target", event.target.value)}>
              <option value="cat:apparel">All apparel</option>
              <option value="cat:home">All home</option>
              {CATALOG.map((item) => <option key={item.id} value={`item:${item.id}`}>{item.name}</option>)}
            </select>
          </FormField>
          {numberInput("% off", "pct")}
        </>;
      case "percentOverThreshold":
        return <>{numberInput("Order over $", "threshold")}{numberInput("% off", "pct")}</>;
      case "fixedOffOverThreshold":
        return <>{numberInput("Order over $", "threshold")}{numberInput("$ off", "amount")}</>;
      case "freeShipping":
        return numberInput("Order over $ (0 = any)", "threshold");
    }
  })();

  const sortedRows = allPromos
    .map((promotion) => {
      const application = pricing.applied.find((candidate) => candidate.id === promotion.id);
      const gate = [promotion.code ? "code" : null, promotion.memberOnly ? "member" : null]
        .filter(Boolean)
        .join("·") || "—";
      return {
        promotion,
        application,
        gate,
        values: {
          name: promotion.name.toLowerCase(),
          kind: PROMO_TYPES[promotion.type].label,
          group: promotion.group || "",
          prio: promotion.priority || 0,
          gate,
        },
      };
    })
    .sort((a, b) => {
      if (!sort.key) return 0;
      const first = a.values[sort.key];
      const second = b.values[sort.key];
      return (first < second ? -1 : first > second ? 1 : 0) * sort.direction;
    });

  const renderDealChip = (promotion: Promotion) => {
    const isActive = activePromo(promotion);
    const application = pricing.applied.find((candidate) => candidate.id === promotion.id);
    const skipped = pricing.skipped.find((candidate) => candidate.id === promotion.id);
    const className = application
      ? "deal-chip deal-chip-applied"
      : isActive
        ? "deal-chip deal-chip-skipped"
        : "deal-chip deal-chip-off";
    const label = application
      ? `✓ ${promotion.name} −${money(application.amountCents)}`
      : isActive
        ? `✗ ${promotion.name}`
        : `◌ ${promotion.name}`;
    const instruction = promotion.code
      ? "Click to remove code"
      : isActive
        ? "Click to switch off"
        : "Click to switch on";
    return (
      <button
        type="button"
        key={promotion.id}
        className={className}
        title={`${skipped?.reason ? `${skipped.reason} · ` : ""}${instruction}`}
        onClick={() => togglePromotion(promotion)}
      >
        {label}
      </button>
    );
  };

  const sortHeader = (key: SortKey, label: string) => (
    <button
      type="button"
      onClick={() => setSort((current) => ({
        key,
        direction: current.key === key ? (current.direction === 1 ? -1 : 1) : 1,
      }))}
    >
      {label}{sort.key === key ? (sort.direction === 1 ? " ▲" : " ▼") : ""}
    </button>
  );

  const shipFree = pricing.shippingCents > 0
    && pricing.shipDiscCents >= pricing.shippingCents;
  const timingMs = hydrated ? pricing.ms.toFixed(2) : "—";
  const activeMode = MODES.find(({ id }) => id === mode) || MODES[0];

  return (
    <main className="site-shell" data-testid="pricing-app">
      <div className="page-wrap">
        <header className="site-header">
          <div>
            <p className="kicker">Goods &amp; Sundry</p>
            <h1>Shop</h1>
          </div>
          <div className="header-actions">
            <button
              type="button"
              className={`button button-member${member ? " is-active" : ""}`}
              aria-pressed={member}
              onClick={() => setMember((current) => !current)}
            >
              {member ? "⬤ Member" : "◯ Member"}
            </button>
            <button
              type="button"
              className="button button-light"
              title="Run the invariant suite"
              onClick={runSuite}
              disabled={testsRunning}
              data-testid="run-tests"
            >
              ⚡ Tests
            </button>
            <button
              type="button"
              className="button button-dark"
              onClick={() => setAdminOpen(true)}
              data-testid="open-admin"
            >
              ⚙ Engine admin
            </button>
          </div>
        </header>

        <div className="checkout-grid">
          <section aria-label="Store products and deals">
            <div className="product-grid">
              {CATALOG.map((item) => {
                const quantity = quantities[item.id] || 0;
                return (
                  <article className={`product-card${quantity ? " has-quantity" : ""}`} key={item.id}>
                    <div className="product-glyph" aria-hidden="true">{GLYPHS[item.id] || "▢"}</div>
                    <h2>{item.name}</h2>
                    <div className="product-meta">
                      <span className="money">{money(item.priceCents)}</span>
                      {quantity === 0 ? (
                        <button
                          type="button"
                          className="quantity-add"
                          aria-label={`Add ${item.name}`}
                          onClick={() => updateQuantity(item.id, 1)}
                        >+</button>
                      ) : (
                        <div className="quantity-stepper" data-testid={`quantity-${item.id}`}>
                          <button type="button" aria-label={`Remove one ${item.name}`} onClick={() => updateQuantity(item.id, -1)}>−</button>
                          <span aria-label={`${quantity} ${item.name} in cart`}>{quantity}</span>
                          <button type="button" aria-label={`Add one ${item.name}`} onClick={() => updateQuantity(item.id, 1)}>+</button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="deals-card">
              <span className="deals-label">Deals</span>
              {groupIds.map((group) => (
                <div className="deal-group" key={group}>
                  <span className="deal-group-label">
                    {group.toUpperCase()} — MAX 1{mode === "stack-all" ? " · IGNORED IN BASELINE" : ""}
                  </span>
                  {toggleablePromos.filter((promotion) => promotion.group === group).map(renderDealChip)}
                </div>
              ))}
              {toggleablePromos.filter((promotion) => !promotion.group).map(renderDealChip)}
              <div className="coupon-entry">
                <label className="visually-hidden" htmlFor="coupon-code">Coupon code</label>
                <input
                  id="coupon-code"
                  value={couponInput}
                  onChange={(event) => {
                    setCouponInput(event.target.value.toUpperCase());
                    setCouponError("");
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") applyCoupon();
                  }}
                  placeholder="COUPON CODE"
                  aria-describedby={couponError ? "coupon-error" : undefined}
                />
                <button type="button" onClick={applyCoupon}>Apply</button>
              </div>
              {couponError && <span className="coupon-error" id="coupon-error" role="alert">{couponError}</span>}
            </div>
            <p className="deal-help">
              Click a deal to switch it off · try codes <strong>WELCOME10</strong> · <strong>VIP20</strong> (members)
            </p>
          </section>

          <aside className="receipt" aria-label="Your order">
            <p className="receipt-title">Your order</p>
            <div
              className={`pricing-mode-summary${mode === "stack-all" ? " is-baseline" : ""}`}
              role="note"
              data-testid="pricing-mode-summary"
            >
              <strong>{activeMode.label}</strong>
              <span>{activeMode.description}</span>
            </div>
            {!pricing.lines.length ? (
              <p className="empty-cart">Cart is empty — add something from the shop.</p>
            ) : (
              <>
                <div className="receipt-lines">
                  {pricing.lines.map((line) => (
                    <div className="receipt-line-block" key={line.itemId}>
                      <div className="receipt-row">
                        <span>{line.qty} × {line.name}</span>
                        <span>{money(line.baseCents)}</span>
                      </div>
                      {line.discounts.map((discount, index) => (
                        <div className="receipt-row receipt-discount" key={`${discount.name}-${index}`}>
                          <span>↳ {discount.name}</span>
                          <span>−{money(discount.amountCents)}</span>
                        </div>
                      ))}
                    </div>
                  ))}
                  <div className="receipt-divider" />
                  <div className="receipt-row"><span>Subtotal</span><span>{money(pricing.subAfterItemsCents)}</span></div>
                  {pricing.orderDiscounts.map((discount, index) => (
                    <div className="receipt-row receipt-discount" key={`${discount.name}-${index}`}>
                      <span>{discount.name}</span><span>−{money(discount.amountCents)}</span>
                    </div>
                  ))}
                  <div className="receipt-row">
                    <span>Shipping</span>
                    <span>
                      {shipFree && <del>{money(pricing.shippingCents)}</del>}
                      <span className={shipFree ? "shipping-free" : ""}>{shipFree ? "FREE" : money(pricing.shippingCents)}</span>
                    </span>
                  </div>
                </div>
                <div className="total-row">
                  <span>Total</span>
                  <strong data-testid="order-total">{money(pricing.totalCents)}</strong>
                </div>
                {pricing.savingsCents > 0 && (
                  <div className="savings-pill">
                    <span>You save ({pricing.applied.length} {pricing.applied.length === 1 ? "deal" : "deals"})</span>
                    <span>−{money(pricing.savingsCents)}</span>
                  </div>
                )}
                <div className="why-panel">
                  <button type="button" className="why-toggle" aria-expanded={whyOpen} onClick={() => setWhyOpen((current) => !current)}>
                    {whyOpen ? "▾" : "▸"} Why this price
                  </button>
                  {whyOpen && (
                    <div>
                      {pricing.applied.map((application) => (
                        <div className="why-applied" key={application.id}>
                          <div><strong>✓ {application.name}</strong><span>−{money(application.amountCents)}</span></div>
                          <p>{application.explain}</p>
                        </div>
                      ))}
                      {pricing.skipped.map((skipped) => (
                        <p className="why-skipped" key={skipped.id}><strong>✗ {skipped.name}</strong> — {skipped.reason}</p>
                      ))}
                      {pricing.note && <p className="pricing-note">{pricing.note}</p>}
                      {suggestions.map((suggestion) => (
                        <div className="deal-suggestion" key={suggestion.item.id}>
                          <div>
                            <strong>✦ Add {suggestion.alreadyInCart ? "1 more " : ""}{suggestion.item.name} (+{money(suggestion.item.priceCents)})</strong>
                            <p>
                              {suggestion.savingsCents > 0
                                ? `You’d pay ${money(suggestion.savingsCents)} LESS overall`
                                : "It’d be effectively free"}
                              {suggestion.trigger ? ` — triggers “${suggestion.trigger}”` : ""}
                            </p>
                          </div>
                          <button type="button" onClick={() => updateQuantity(suggestion.item.id, 1)}>Add</button>
                        </div>
                      ))}
                      <p className="timing">{timingMs} ms · {pricing.combosTried} {pricing.combosTried === 1 ? "combination" : "combinations"} · {activeMode.label.toLowerCase()}</p>
                    </div>
                  )}
                </div>
              </>
            )}
          </aside>
        </div>
      </div>

      {theaterOpen && (
        <div className="test-theater" role="status" aria-live="polite" data-testid="test-theater">
          <span className="test-theater-label"><i className={testsRunning ? "is-running" : ""}>●</i> Invariant tests</span>
          <strong className={allTestsPassed ? "test-success" : ""}>
            {testsRunning
              ? currentTest?.name || "Starting…"
              : allTestsPassed
                ? `All ${tests.length} invariants held`
                : `${tests.length - testPassCount} FAILED`}
          </strong>
          <span>{testsRunning ? "random test carts are streaming through the shop" : "your cart is restored · details in ⚙ Engine admin"}</span>
          <div className="test-dots">
            {tests.map((test) => (
              <i
                key={test.name}
                className={test.running ? "is-running" : test.pass ? "is-passing" : "is-failing"}
                title={test.name}
              >●</i>
            ))}
            {!testsRunning && (
              <button type="button" aria-label="Dismiss test results" onClick={() => setTheaterOpen(false)}>✕</button>
            )}
          </div>
        </div>
      )}

      {adminOpen && (
        <div className="modal-shell">
          <button type="button" className="modal-backdrop" aria-label="Close engine admin" onClick={closeAdmin} />
          <div
            className="admin-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-title"
            tabIndex={-1}
            ref={dialogRef}
            data-testid="admin-modal"
          >
            <header className="admin-header">
              <h2 id="admin-title">⚙ Engine admin</h2>
              <div className="admin-header-actions">
                <span className="admin-timing">{timingMs} ms · {pricing.combosTried} combos</span>
                <div className="mode-switcher" aria-label="Pricing mode">
                  {MODES.map(({ id, label, description }) => (
                    <button type="button" key={id} className={mode === id ? "is-active" : ""} aria-pressed={mode === id} title={description} onClick={() => setMode(id)}>{label}</button>
                  ))}
                </div>
                <button type="button" className="admin-close" aria-label="Close engine admin" onClick={closeAdmin}>✕</button>
              </div>
            </header>
            <div className="admin-content">
              <p className={`admin-mode-summary${mode === "stack-all" ? " is-baseline" : ""}`}>
                <strong>{activeMode.label}</strong>
                <span>{activeMode.description}</span>
              </p>
              <div className="admin-section-heading">
                <h3>Promotions — each row is pure data</h3>
                <span>{Object.keys(PROMO_TYPES).length} kinds registered in the engine</span>
              </div>
              <div className="promotion-table-wrap">
                <div className="promotion-table" role="table" aria-label="Promotions">
                  <div className="promotion-head" role="row">
                    <span />
                    {sortHeader("name", "Promo")}
                    {sortHeader("kind", "Kind")}
                    {sortHeader("group", "Group")}
                    {sortHeader("prio", "Prio")}
                    {sortHeader("gate", "Gate")}
                    <span />
                  </div>
                  {sortedRows.map(({ promotion, application, gate }) => {
                    const isActive = activePromo(promotion);
                    const enteredCoupon = Boolean(promotion.code && coupons.includes(promotion.code));
                    return (
                      <div className={`promotion-row${application ? " is-applying" : ""}${isActive ? "" : " is-disabled"}`} role="row" key={promotion.id}>
                        <button
                          type="button"
                          className="promo-dot"
                          title={promotion.code ? (enteredCoupon ? "Remove code" : "Coupon — shopper enters the code at checkout") : isActive ? "Switch off" : "Switch on"}
                          aria-label={`${isActive ? "Disable" : "Enable"} ${promotion.name}`}
                          onClick={() => {
                            if (!promotion.code || enteredCoupon) togglePromotion(promotion);
                          }}
                        >{isActive ? "⬤" : "◯"}</button>
                        <strong>{promotion.name}{application && <em>✓ applying · −{money(application.amountCents)}</em>}</strong>
                        <span>{PROMO_TYPES[promotion.type].label}</span>
                        <code className={promotion.group ? "has-group" : ""}>{promotion.group || "—"}</code>
                        <code>{promotion.priority || 0}</code>
                        <code>{gate}</code>
                        {promotion.custom ? (
                          <button type="button" className="remove-promo" aria-label={`Remove ${promotion.name}`} onClick={() => setCustomPromos((current) => current.filter((candidate) => candidate.id !== promotion.id))}>×</button>
                        ) : <span />}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="admin-lower-grid">
                <section className="admin-card builder-card">
                  <h3>Add a deal — new promos are just data</h3>
                  <div className="builder-fields">
                    <FormField label="Kind" wide>
                      <select value={builder.type} onChange={(event) => setBuilderField("type", event.target.value as PromotionKind)}>
                        {(Object.keys(PROMO_TYPES) as PromotionKind[]).map((kind) => <option value={kind} key={kind}>{PROMO_TYPES[kind].label}</option>)}
                      </select>
                    </FormField>
                    {builderFields}
                  </div>
                  <div className="builder-options">
                    <FormField label="Exclusivity group" wide>
                      <select value={builder.group} onChange={(event) => setBuilderField("group", event.target.value)}>
                        <option value="">None — stacks with anything</option>
                        <option value="apparel">apparel (exclusive)</option>
                        <option value="order">order (exclusive)</option>
                      </select>
                    </FormField>
                    <button
                      type="button"
                      className="member-switch"
                      role="switch"
                      aria-checked={builder.memberOnly}
                      onClick={() => setBuilderField("memberOnly", !builder.memberOnly)}
                    >
                      <span className={builder.memberOnly ? "is-active" : ""}><i /></span>
                      Members only
                    </button>
                  </div>
                  <div className="builder-submit">
                    <button
                      type="button"
                      onClick={() => {
                        setCustomPromos((current) => [...current, customPreview]);
                        setNextCustomId((current) => current + 1);
                      }}
                    >Add deal</button>
                    <p>→ “{customPreview.name}”</p>
                  </div>
                </section>

                <section className="admin-card tests-card">
                  <div className="tests-heading">
                    <h3>Invariant tests</h3>
                    <strong className={allTestsPassed ? "test-success" : ""}>
                      {testsRunning ? `${testPassCount}/${makeTests().length} …` : tests.length ? `${testPassCount}/${tests.length} passed` : ""}
                    </strong>
                  </div>
                  {!tests.length && <p className="tests-intro">Hundreds of random carts try to break the engine: negative totals, accounting drift, double-applies, order dependence, a beatable optimizer, or a blown time budget.</p>}
                  {tests.map((test) => (
                    <div className="admin-test-row" key={test.name}>
                      <div>
                        <i className={test.running ? "is-running" : test.pass ? "is-passing" : "is-failing"}>●</i>
                        <strong>{test.name}</strong>
                        {!test.running && <span>{test.ms} ms</span>}
                      </div>
                      <code>{test.running ? "running…" : test.detail}</code>
                    </div>
                  ))}
                  <button type="button" className="run-tests-admin" onClick={runSuite} disabled={testsRunning}>
                    {testsRunning ? "Running…" : tests.length ? "Run again" : "Run tests"}
                  </button>
                </section>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
