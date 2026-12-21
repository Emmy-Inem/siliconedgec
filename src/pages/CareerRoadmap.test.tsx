import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HelmetProvider } from "react-helmet-async";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CareerRoadmap from "./CareerRoadmap";
import { PROGRAMS, type RoadmapCourse } from "@/lib/career-roadmap";

const mocks = vi.hoisted(() => ({
  courses: {} as Record<string, RoadmapCourse>,
  currency: "NGN",
  rate: 1,
  gaEvent: vi.fn(),
  metaEvent: vi.fn(),
  metaCustomEvent: vi.fn(),
  tikTokEvent: vi.fn(),
  googleAdsConversion: vi.fn(),
  googleAdsCourseRegisterClick: vi.fn(),
  linkedInEvent: vi.fn(),
}));

vi.mock("@/components/Header", () => ({ Header: () => <header>Header</header> }));
vi.mock("@/components/Footer", () => ({ Footer: () => <footer>Footer</footer> }));
vi.mock("@/hooks/usePublicInstructors", () => ({
  usePublicInstructors: () => ({
    data: [
      { id: "inst-1", name: "Fauziyah Zakariyah", role: "Cloud Instructor", bio: "Azure specialist.", avatar_url: null, students_count: null, courses: [{ id: "1c6b8aa4-a2b0-4990-8241-1f317217ea1f", title: "Cloud Engineering - Microsoft Azure", is_published: true }] },
    ],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));
vi.mock("@/hooks/useCareerRoadmaps", () => ({
  useCareerRoadmaps: () => ({ data: mocks.courses, isLoading: false, isError: false }),
}));
vi.mock("@/hooks/useSiteSettings", () => ({
  useSiteSettings: () => ({ data: { contact_email: "info@siliconedgec.com", whatsapp_number: "447741247592" } }),
}));
vi.mock("@/hooks/useLocalizedPrice", () => ({
  useLocalizedPrice: () => ({
    currency: mocks.currency,
    isNgn: mocks.currency === "NGN",
    ready: true,
    convert: (n: number) => n * mocks.rate,
    format: (n: number) =>
      mocks.currency === "NGN"
        ? `₦${Math.round(n).toLocaleString("en-NG")}`
        : `£${Math.round(n * mocks.rate).toLocaleString("en-GB")}`,
  }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    storage: {
      from: () => ({
        getPublicUrl: () => ({ data: { publicUrl: "https://example.com/avatar.jpg" } }),
      }),
    },
    from: () => ({
      select: () => ({
        order: () => ({
          limit: () => Promise.resolve({ data: [] }),
        }),
        eq: () => ({
          maybeSingle: () => Promise.resolve({ data: null }),
        }),
      }),
    }),
  },
}));
vi.mock("@/lib/analytics", () => ({
  gaEvent: mocks.gaEvent,
  metaEvent: mocks.metaEvent,
  metaCustomEvent: mocks.metaCustomEvent,
  tikTokEvent: mocks.tikTokEvent,
  googleAdsConversion: mocks.googleAdsConversion,
  googleAdsCourseRegisterClick: mocks.googleAdsCourseRegisterClick,
  linkedInEvent: mocks.linkedInEvent,
  setGoogleAdsUserData: vi.fn(),
}));

function CheckoutSpy() {
  const loc = useLocation();
  return <div data-testid="checkout-dest">{loc.pathname}{loc.search}</div>;
}

const sampleCourses: Record<string, RoadmapCourse> = {
  cloud: {
    id: "1c6b8aa4-a2b0-4990-8241-1f317217ea1f",
    slug: PROGRAMS.cloud.slug,
    title: "Cloud Engineering - Microsoft Azure",
    description: null,
    category: "Cloud",
    price: 100000,
    discount_price: null,
    duration_weeks: 12,
    duration_hours: 120,
    thumbnail_url: "https://example.com/cloud.jpg",
    start_date: "2027-01-10",
    instructor: { id: "inst-1", name: "Fauziyah Zakariyah", role: "Cloud Instructor", avatar_url: "https://example.com/f.jpg" },
    modules: [{ title: "Month 1 - Week 1: Cloud foundations", order_index: 0, month: 1, lessons: ["Azure portal & RBAC"] }],
  },
  cybersecurity: {
    id: "130b215d-8f37-41d4-8dc2-837a92e1b58c",
    slug: PROGRAMS.cybersecurity.slug,
    title: "Cybersecurity",
    description: null,
    category: "Cybersecurity",
    price: 100000,
    discount_price: null,
    duration_weeks: 12,
    duration_hours: 120,
    thumbnail_url: "/banners/cybersecurity.jpg",
    start_date: "2027-01-10",
    instructor: { id: "inst-2", name: "Tayo", role: "Cybersecurity Instructor", avatar_url: "https://example.com/t.jpg" },
    modules: [{ title: "Month 1 - Week 1: Security foundations", order_index: 0, month: 1, lessons: ["Threat modelling"] }],
  },
  ai: {
    id: "a11b0001-1111-4000-8000-000000000001",
    slug: PROGRAMS.ai.slug,
    title: "AI as an Accelerator",
    description: null,
    category: "AI",
    price: 100000,
    discount_price: null,
    duration_weeks: 8,
    duration_hours: 80,
    thumbnail_url: "https://example.com/ai.jpg",
    start_date: "2027-01-10",
    instructor: { id: "inst-3", name: "Sophie Bennett", role: "AI Instructor", avatar_url: "https://example.com/s.jpg" },
    modules: [{ title: "Month 1 - Week 1: AI foundations", order_index: 0, month: 1, lessons: ["Prompt engineering"] }],
  },
};

function renderPage(initialEntry = "/career-roadmap") {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <HelmetProvider>
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Routes>
            <Route path="/career-roadmap" element={<CareerRoadmap />} />
            <Route path="/career-roadmap/:program" element={<CareerRoadmap />} />
            <Route path="/checkout" element={<CheckoutSpy />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </HelmetProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.courses = sampleCourses;
  mocks.currency = "NGN";
  mocks.rate = 1;
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(cleanup);

describe("CareerRoadmap landing page conversion experience", () => {
  it("renders the updated hero, exact DB course names, instructors, and Naira instalment affordability", () => {
    renderPage();

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Build Real Tech Skills. Learn Directly from Industry Professionals.",
    );
    expect(screen.getByRole("button", { name: /Choose Your Programme/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Explore Payment Plans/i })).toBeInTheDocument();
    expect(screen.getByText("Live Instructor-Led Classes")).toBeInTheDocument();
    expect(screen.getByText("Hands-On Practical Projects")).toBeInTheDocument();
    expect(screen.getByText("Flexible Payment Plans")).toBeInTheDocument();
    expect(screen.getByText("Certificate of Completion")).toBeInTheDocument();

    const cloudCard = screen.getByTestId("program-card-cloud");
    expect(within(cloudCard).getByText("Cloud Engineering - Microsoft Azure")).toBeInTheDocument();
    expect(within(cloudCard).getByText("Fauziyah Zakariyah")).toBeInTheDocument();
    expect(within(cloudCard).getByText("Start with approximately ₦25,000")).toBeInTheDocument();
    expect(within(cloudCard).getByText("₦100,000 total programme fee")).toBeInTheDocument();
    expect(within(cloudCard).getByText("Flexible instalment plans available")).toBeInTheDocument();

    const cyberCard = screen.getByTestId("program-card-cybersecurity");
    expect(within(cyberCard).getByRole("heading", { name: "Cybersecurity", level: 3 })).toBeInTheDocument();
    expect(within(cyberCard).getByText("Tayo")).toBeInTheDocument();

    const aiCard = screen.getByTestId("program-card-ai");
    expect(within(aiCard).getByText("AI as an Accelerator")).toBeInTheDocument();
    expect(within(aiCard).getByText("Sophie Bennett")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Meet your instructors", level: 2 })).toBeInTheDocument();

    // Visiting the landing page must never fire a Purchase event.
    expect(mocks.googleAdsConversion).not.toHaveBeenCalled();
  });

  it("displays localized international pricing for UK visitors", () => {
    mocks.currency = "GBP";
    mocks.rate = 0.00053;
    renderPage();

    const cloudCard = screen.getByTestId("program-card-cloud");
    expect(within(cloudCard).getByText("Start with approximately £13")).toBeInTheDocument();
    expect(within(cloudCard).getByText("£53 total programme fee")).toBeInTheDocument();
  });

  it("allows guests to reveal the roadmap without registering and jump directly to guest checkout", () => {
    renderPage();

    const cyberCard = screen.getByTestId("program-card-cybersecurity");
    fireEvent.click(within(cyberCard).getByRole("button", { name: /View Full Roadmap/i }));

    expect(screen.getByRole("heading", { name: "Cybersecurity", level: 2 })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Enrol in This Programme/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Speak to Our Admissions Team/i })).toBeInTheDocument();

    // Clicking Enrol Now on Cloud Engineering navigates directly to /checkout for that course.
    const cloudCard = screen.getByTestId("program-card-cloud");
    fireEvent.click(within(cloudCard).getByRole("button", { name: /Enrol Now/i }));

    expect(screen.getByTestId("checkout-dest")).toHaveTextContent(
      `/checkout?course=${PROGRAMS.cloud.slug}&plan=installment_4&cohort=2027-01-10`,
    );
    expect(mocks.gaEvent).toHaveBeenCalledWith(
      "enrol_now_clicked",
      expect.objectContaining({ program: "cloud", course_id: sampleCourses.cloud.id, payment_plan: "installment_4" }),
    );
  });

  it("allows changing the selected programme directly in the Admissions Support section", () => {
    renderPage();

    const selector = screen.getByLabelText(/Selected programme/i) as HTMLSelectElement;
    expect(selector.value).toBe("cloud");

    fireEvent.change(selector, { target: { value: "ai" } });
    expect(selector.value).toBe("ai");
    expect(mocks.gaEvent).toHaveBeenCalledWith(
      "programme_selected",
      expect.objectContaining({ program: "ai", course_id: sampleCourses.ai.id }),
    );
  });

  it("clicks Register on a course card to pre-select that programme and scroll down to the admissions form", () => {
    renderPage();

    const aiCard = screen.getByTestId("program-card-ai");
    fireEvent.click(within(aiCard).getByRole("button", { name: /Register/i }));

    const selector = screen.getByLabelText(/Selected programme/i) as HTMLSelectElement;
    expect(selector.value).toBe("ai");
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
    expect(mocks.gaEvent).toHaveBeenCalledWith("course_register_click", { course_id: sampleCourses.ai.id });
    expect(mocks.googleAdsCourseRegisterClick).toHaveBeenCalledWith(sampleCourses.ai.id);
  });
});
