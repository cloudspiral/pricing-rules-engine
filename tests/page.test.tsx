// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import Home from "../app/page";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Goods & Sundry interactions", () => {
  it("uses a stable timing placeholder during server rendering", () => {
    const html = renderToString(<Home />);
    expect(html).toContain("—");
    expect(html).not.toMatch(/\d+\.\d+<!-- --> ms/);
  });

  it("renders the staged stack-all checkout", () => {
    render(<Home />);
    expect(screen.getAllByRole("article")).toHaveLength(10);
    expect(screen.getByTestId("order-total").textContent).toBe("$138.72");
    expect(screen.getByTestId("quantity-tee").textContent).toContain("3");
    expect(screen.getByTestId("pricing-mode-summary").textContent).toMatch(/Stack all baseline.*Hypothetical comparison/i);
    expect(screen.getAllByText(/IGNORED IN BASELINE/)).toHaveLength(2);
  });

  it("switches pricing mode through the admin and closes on Escape", () => {
    render(<Home />);
    fireEvent.click(screen.getByTestId("open-admin"));
    expect(screen.getByTestId("admin-modal")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Priority" }));
    expect(screen.getByTestId("order-total").textContent).toBe("$188.28");
    expect(screen.getByTestId("pricing-mode-summary").textContent).toMatch(/Priority.*Enforces max-one groups/i);
    expect(screen.queryByText(/IGNORED IN BASELINE/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Best combo" }));
    expect(screen.getByTestId("order-total").textContent).toBe("$178.92");
    expect(screen.getByTestId("pricing-mode-summary").textContent).toMatch(/Best combo.*lowest valid shopper total/i);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByTestId("admin-modal")).toBeNull();
  });

  it("validates coupons and activates a valid code", () => {
    render(<Home />);
    const coupon = screen.getByPlaceholderText("COUPON CODE");
    fireEvent.change(coupon, { target: { value: "not-real" } });
    fireEvent.keyDown(coupon, { key: "Enter" });
    expect(screen.getByRole("alert").textContent).toMatch(/isn’t a valid code/);
    fireEvent.change(coupon, { target: { value: "welcome10" } });
    fireEvent.keyDown(coupon, { key: "Enter" });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("button", { name: /WELCOME10 — \$10 off any order/ })).toBeTruthy();
  });

  it("adds the staged custom deal and reprices the best combination", () => {
    render(<Home />);
    fireEvent.click(screen.getByTestId("open-admin"));
    fireEvent.click(screen.getByRole("button", { name: "Best combo" }));
    fireEvent.click(screen.getByRole("button", { name: "Add deal" }));
    expect(screen.getByTestId("order-total").textContent).toBe("$173.80");
    expect(screen.getAllByText(/\$25 off orders over \$150/, { selector: "strong" })).toHaveLength(2);
  });

  it("streams test carts and restores the shopper state", async () => {
    vi.useFakeTimers();
    render(<Home />);
    const initialQuantity = screen.getByTestId("quantity-tee").textContent;
    fireEvent.click(screen.getByTestId("run-tests"));
    expect(screen.getByTestId("test-theater")).toBeTruthy();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4_000);
    });
    expect(screen.getByTestId("test-theater").textContent).toMatch(/All 7 invariants held/);
    expect(screen.getByTestId("quantity-tee").textContent).toBe(initialQuantity);
  }, 15_000);
});
