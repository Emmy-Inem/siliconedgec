import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HelmetProvider } from "react-helmet-async";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import GuestCheckout from "./GuestCheckout";
import GuestCheckoutSuccess from "./GuestCheckoutSuccess";
import { PROGRAMS } from "@/lib/career-roadmap";

const mocks = vi.hoisted(() => ({
  fetchQuote: vi.fn(),
  initCheckout: vi.fn(),
  verifyCheckout: vi.fn(),
  gaEvent: vi.fn(),
  metaEvent: vi.fn(),
  metaCustomEvent: vi.fn(),
  tikTokEvent: vi.fn(),
  googleAdsConversion: vi.fn(),
  linkedInEvent: vi.fn(),
  affiliateCode: "AFF-TEST-01" as string | null,
}));

vi.mock("@/components/Header", () => ({ Header: () => <header>Header</header> }));
vi.mock("@/components/Footer", () => ({ Footer: () => <footer>Footer</footer> }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: null }) }));
vi.mock("@/hooks/useCareerRoadmaps", () => ({
  useCareerRoadmaps: () => ({
    data: {
      cloud: {
        id: "1c6b8aa4-a2b0-4990-8241-1f317217ea1f",
        slug: PROGRAMS.cloud.slug,
        title: "Cloud Engineering - Microsoft Azure",
        price: 100000,
        start_date: "2027-01-10",
        duration_weeks: 12,
        modules: [],
      },
    },
    isLoading: false,
  }),
}));
vi.mock("@/hooks/useSiteSettings", () => ({
  useSiteSettings: () => ({ data: { contact_email: "info@siliconedgec.com", whatsapp_number: "447741247592" } }),
}));
vi.mock("@/hooks/useLocalizedPrice", () => ({
  useLocalizedPrice: () => ({ currency: "NGN", isNgn: true, ready: true, convert: (n: number) => n, format: (n: number) => `₦${n}` }),
}));
vi.mock("@/components/AffiliateTracker", () => ({
  getStoredAffiliateCode: () => mocks.affiliateCode,
}));
vi.mock("@/lib/guest-checkout-client", () => ({
  isLocalSandboxRuntime: () => false,
  fetchGuestCheckoutQuote: (...args: any[]) => mocks.fetchQuote(...args),
  initializeGuestCheckout: (...args: any[]) => mocks.initCheckout(...args),
  verifyGuestCheckout: (...args: any[]) => mocks.verifyCheckout(...args),
}));
vi.mock("@/lib/analytics", () => ({
  gaEvent: mocks.gaEvent,
  metaEvent: mocks.metaEvent,
  metaCustomEvent: mocks.metaCustomEvent,
  tikTokEvent: mocks.tikTokEvent,
  googleAdsConversion: mocks.googleAdsConversion,
  linkedInEvent: mocks.linkedInEvent,
  setGoogleAdsUserData: vi.fn(),
}));
vi.mock("@/lib/journey-tracking", () => ({
  trackJourney: vi.fn(),
}));

const sampleQuote = {
  course_id: "1c6b8aa4-a2b0-4990-8241-1f317217ea1f",
  course_slug: PROGRAMS.cloud.slug,
  course_title: "Cloud Engineering - Microsoft Azure",
  start_date: "2027-01-10",
  duration_weeks: 12,
  currency: "NGN",
  factor: 100,
  fx_rate: 1,
  total_minor: 10000000,
  plans: [
    {
      id: "installment_4",
      label: "Pay in 4 instalments",
      count: 4,
      eligible: true,
      currency: "NGN",
      factor: 100,
      total_minor: 10000000,
      payable_today_minor: 2500000,
      remaining_minor: 7500000,
      per_payment_minor: 2500000,
      schedule: [
        { number: 1, amount_minor: 2500000, due_at: "2026-12-21T00:00:00.000Z" },
        { number: 2, amount_minor: 2500000, due_at: "2026-12-28T00:00:00.000Z" },
        { number: 3, amount_minor: 2500000, due_at: "2027-01-04T00:00:00.000Z" },
        { number: 4, amount_minor: 2500000, due_at: "2027-01-11T00:00:00.000Z" },
      ],
      deadline: "2027-03-28T00:00:00.000Z",
      next_due_at: "2026-12-28T00:00:00.000Z",
    },
    {
      id: "full",
      label: "Pay in full",
      count: 1,
      eligible: true,
      currency: "NGN",
      factor: 100,
      total_minor: 10000000,
      payable_today_minor: 10000000,
      remaining_minor: 0,
      per_payment_minor: 10000000,
      schedule: [{ number: 1, amount_minor: 10000000, due_at: "2026-12-21T00:00:00.000Z" }],
      deadline: null,
      next_due_at: null,
    },
  ],
};

function renderRoute(initialEntry: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <HelmetProvider>
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Routes>
            <Route path="/checkout" element={<GuestCheckout />} />
            <Route path="/checkout/success" element={<GuestCheckoutSuccess />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </HelmetProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
  mocks.affiliateCode = "AFF-TEST-01";
  mocks.fetchQuote.mockResolvedValue(sampleQuote);
});

afterEach(cleanup);

describe("GuestCheckout & GuestCheckoutSuccess UI", () => {
  it("allows anonymous visitors to review the server-confirmed schedule, updates the Pay CTA dynamically, and carries affiliate code", async () => {
    renderRoute(`/checkout?course=${PROGRAMS.cloud.slug}&plan=installment_4`);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Pay ₦25,000 and Enrol/i })).toBeInTheDocument();
    });

    expect(screen.getByText(/Referral partner attribution preserved/i)).toBeInTheDocument();
    expect(screen.getByText(/Confirmed payment schedule/i)).toBeInTheDocument();

    // Switching to Pay in full updates the Pay button amount to ₦100,000.
    fireEvent.click(screen.getByRole("radio", { name: /Pay in full/i }));
    expect(screen.getByRole("button", { name: /Pay ₦100,000 and Enrol/i })).toBeInTheDocument();
  });

  it("displays the verified Payment Successful confirmation page only after server verification", async () => {
    mocks.verifyCheckout.mockResolvedValue({
      verified: true,
      sandbox: true,
      firstConfirmation: true,
      reference: "SE-SBINST-12345",
      courseId: "1c6b8aa4-a2b0-4990-8241-1f317217ea1f",
      courseTitle: "Cloud Engineering - Microsoft Azure",
      courseSlug: PROGRAMS.cloud.slug,
      startDate: "2027-01-10",
      durationWeeks: 12,
      plan: "installment_4",
      currency: "NGN",
      amountPaidMinor: 2500000,
      totalMinor: 10000000,
      remainingMinor: 7500000,
      nextDueAt: "2026-12-28T00:00:00.000Z",
      finalDeadline: "2027-03-28T00:00:00.000Z",
      schedule: [
        { number: 1, amount_minor: 2500000, due_at: "2026-12-21T00:00:00.000Z", status: "paid" },
        { number: 2, amount_minor: 2500000, due_at: "2026-12-28T00:00:00.000Z", status: "unpaid" },
      ],
      activationState: "new_account_invited",
      customerEmailMasked: "ch***@example.com",
      agreementId: "plan-1",
    });

    renderRoute("/checkout/success?reference=SE-SBINST-12345&token=tok123");

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /Payment Successful\. Welcome to Silicon Edge Consulting!/i })).toBeInTheDocument();
    });

    expect(screen.getByText("Cloud Engineering - Microsoft Azure")).toBeInTheDocument();
    expect(screen.getByText("SE-SBINST-12345")).toBeInTheDocument();
    expect(screen.getByText("₦75,000")).toBeInTheDocument();
    expect(screen.getByText(/secure account activation link/i)).toBeInTheDocument();
    expect(screen.getByText("info@siliconedgec.com")).toBeInTheDocument();
  });

  it("never shows success or grants access when server verification reports payment failed", async () => {
    mocks.verifyCheckout.mockResolvedValue({
      verified: false,
      failed: true,
      sandbox: true,
      message: "Payment was declined. No enrolment was created.",
    });

    renderRoute("/checkout/success?reference=SE-FAIL-999&token=tok999");

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /Payment Not Completed/i })).toBeInTheDocument();
    });
    expect(screen.queryByText(/Payment Successful/i)).not.toBeInTheDocument();
    expect(mocks.googleAdsConversion).not.toHaveBeenCalled();
  });
});
