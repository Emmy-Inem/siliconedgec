import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RoadmapLeadForm } from "./RoadmapLeadForm";
import { PROGRAMS, type RoadmapCourse } from "@/lib/career-roadmap";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), invoke: vi.fn(), conversion: vi.fn(), ga: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: mocks.rpc, functions: { invoke: mocks.invoke } } }));
vi.mock("@/lib/analytics", () => ({ googleAdsConversion: mocks.conversion, gaEvent: mocks.ga }));

const course: RoadmapCourse = {
  id: "130b215d-8f37-41d4-8dc2-837a92e1b58c", slug: PROGRAMS.cybersecurity.slug, title: "Cybersecurity Fundamentals & Network Security",
  description: null, category: "Cybersecurity", price: 100000, discount_price: null, duration_weeks: 12, duration_hours: 40,
  thumbnail_url: null, start_date: null, modules: [],
};

function CoursePage() {
  const loc = useLocation();
  return <p>Course page {loc.pathname}{loc.search}</p>;
}

const renderForm = (c: RoadmapCourse | undefined = course) => render(
  <MemoryRouter initialEntries={["/career-roadmap/cybersecurity?utm_source=google&utm_campaign=cyber"]}>
    <Routes>
      <Route path="/career-roadmap/:program" element={<RoadmapLeadForm program={PROGRAMS.cybersecurity} course={c} courseUnavailable={!c} />} />
      <Route path="/courses/:slug" element={<CoursePage />} />
    </Routes>
  </MemoryRouter>,
);

const fill = (email = "ada@example.com") => {
  fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Ada Example" } });
  fireEvent.change(screen.getByLabelText("Email address"), { target: { value: email } });
};
const submitBtn = () => screen.getByRole("button", { name: /Reveal My Roadmap/ });

beforeEach(() => { vi.resetAllMocks(); mocks.invoke.mockResolvedValue({}); sessionStorage.clear(); localStorage.clear(); });
afterEach(cleanup);

describe("Career Roadmap lead form", () => {
  it("rejects invalid details without saving or counting a lead", () => {
    renderForm();
    fireEvent.focus(screen.getByLabelText("Full name"));
    fill("not-an-email");
    fireEvent.click(submitBtn());
    expect(screen.getByText("Please enter a valid email address.")).toBeInTheDocument();
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.conversion).not.toHaveBeenCalled();
    // Starting the form is measured (once per page load); it is never a lead.
    expect(mocks.ga.mock.calls.map((c) => c[0])).toEqual(["lead_form_started"]);
  });

  it("requires a country code for a WhatsApp number but not the number itself", () => {
    renderForm();
    fill();
    fireEvent.change(screen.getByLabelText("WhatsApp number"), { target: { value: "7700 900123" } });
    fireEvent.click(submitBtn());
    expect(screen.getByText("Please choose your country code.")).toBeInTheDocument();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("saves the lead with the selected course, tracks one Lead, then redirects without personal data in the URL", async () => {
    mocks.rpc.mockResolvedValue({ data: { id: "lead-1", duplicate: false, is_test: false }, error: null });
    renderForm();
    fill();
    fireEvent.change(screen.getByLabelText("Country code"), { target: { value: "United Kingdom" } });
    fireEvent.change(screen.getByLabelText("WhatsApp number"), { target: { value: "07700 900123" } });
    fireEvent.click(screen.getByLabelText(/Email me relevant course updates/));
    fireEvent.click(submitBtn());

    await waitFor(() => expect(screen.getByText(`Course page /courses/${course.slug}`)).toBeInTheDocument());
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
    const [fn, { p }] = mocks.rpc.mock.calls[0];
    expect(fn).toBe("submit_enquiry");
    expect(p).toMatchObject({
      lead_type: "roadmap", course_id: course.id, contact_name: "Ada Example", email: "ada@example.com",
      phone: "+44 7700 900123", email_consent: true, whatsapp_consent: false,
    });
    expect(mocks.conversion).toHaveBeenCalledTimes(1);
    expect(mocks.conversion.mock.calls[0][0]).toBe("Lead");
    // Automatic lead alert emails are paused.
    expect(mocks.invoke).not.toHaveBeenCalled();
    expect(JSON.stringify(mocks.conversion.mock.calls)).not.toContain("ada@example.com");
    expect(JSON.stringify(mocks.ga.mock.calls)).not.toMatch(/ada@example\.com|Ada Example|7700/);
    expect(mocks.ga.mock.calls.map((c) => c[0])).toEqual(expect.arrayContaining(["lead_submitted", "course_page_redirect"]));
    expect(JSON.parse(sessionStorage.getItem("sec_roadmap_arrival")!).slug).toBe(course.slug);
    expect(JSON.parse(sessionStorage.getItem("sec_course_enquiry_draft")!)).toMatchObject({ name: "Ada Example", country: "United Kingdom", phone: "07700 900123" });
  });

  it("does not count a server duplicate as a new conversion but still continues", async () => {
    mocks.rpc.mockResolvedValue({ data: { id: "lead-1", duplicate: true, is_test: false }, error: null });
    renderForm();
    fill();
    fireEvent.click(submitBtn());
    await waitFor(() => expect(screen.getByText(/Course page/)).toBeInTheDocument());
    expect(mocks.conversion).not.toHaveBeenCalled();
    expect(mocks.ga.mock.calls.map((c) => c[0])).not.toContain("lead_submitted");
  });

  it("keeps the visitor's details and allows a retry when saving fails", async () => {
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { message: "rate_limited" } });
    renderForm();
    fill();
    fireEvent.click(submitBtn());
    expect(await screen.findByText(/sent several enquiries/)).toBeInTheDocument();
    expect(screen.getByLabelText("Full name")).toHaveValue("Ada Example");
    expect(mocks.conversion).not.toHaveBeenCalled();
    expect(submitBtn()).not.toBeDisabled();
  });

  it("prevents duplicate submissions while saving", async () => {
    let resolve!: (v: unknown) => void;
    mocks.rpc.mockReturnValue(new Promise((r) => { resolve = r; }));
    renderForm();
    fill();
    fireEvent.click(submitBtn());
    expect(await screen.findByText("Preparing your 90-day career roadmap...")).toBeInTheDocument();
    fireEvent.submit(screen.getByRole("button", { name: /Preparing/ }).closest("form")!);
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
    resolve({ data: { id: "lead-5", duplicate: false, is_test: false }, error: null });
    await waitFor(() => expect(screen.getByText(/Course page/)).toBeInTheDocument());
  });

  it("silently drops honeypot submissions", () => {
    const { container } = renderForm();
    fill();
    fireEvent.change(container.querySelector('input[name="website"]')!, { target: { value: "spam" } });
    fireEvent.click(submitBtn());
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
