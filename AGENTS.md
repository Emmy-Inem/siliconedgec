# Project Architecture Rules

- Keep flagship curriculum blueprints in shared programme data and apply curriculum changes explicitly, preserving existing module/lesson IDs and content; public reads must never migrate learner work.

- Capture unpaid course registration interest through the shared enquiry submission into private leads, never webinar registration or enrollment writes; payment-verified access remains independent.

- Use the shared in-memory administrator-report refresh policy on polling reports, preserving explicit refetch and save invalidation; this prevents unattended tabs repeatedly loading private reports without persisting sensitive data.

- Derive email-verification presentation from server-issued identities through the shared verification helper, never editable user metadata; password recovery requires a recovery-specific signal.

- Validate post-auth destinations with the shared local-path helper, and defer database work outside auth callbacks to avoid open redirects and auth-lock deadlocks.

- Public course reads must remain side-effect-free; curriculum seeding and price/schedule writes must not run during listing or detail hydration, because scanner visits can otherwise trigger redundant writes.
- Persist only public settings and homepage presentation data with the existing freshness timestamp; never persist checkout/access data, and always fetch on administrator invalidation so savings do not hide saved changes.

- Keep optional journey events consent-gated, query-free and allowlisted; aggregate signup cohorts and inactive-session endpoints on the server, and give AI only administrator-authorized counts so inferred motives never masquerade as observed outcomes.
- Generate analytics AI summaries only on explicit administrator request from server-fetched reports; categorize stored paths before AI handoff and stream the result so personal identifiers and fabricated browser counts cannot enter summaries.

- Mount one persistent AI Coach in the app shell, with course context from the shared course cache and embedded existing support chat; keep WhatsApp inside it to prevent competing floating launchers.

- Weekly database backups must upload directly to the designated SEC Website Backup folder by its stable Google Drive folder ID, because name-based folder discovery can select the wrong folder.
- Apply ordinary-copy colour normalization in global CSS with semantic surface tokens and explicit interactive-state exclusions, so pages and portal-rendered dialogs remain consistent without altering layouts or action colours.
- Keep private-route indexing policy in a shared helper used by the route head guard and SEO component, so admin and learner pages cannot accidentally inherit public metadata.
- Keep the build-time static sitemap mechanism, paginate published content queries, and preserve each unavailable source independently; never derive lastmod from generation time.
- Send Google pageviews once per navigation, excluding admin paths and sensitive query parameters, so public navigation is measurable without leaking callback or recovery data.
- Keep passive internal analytics gated before authentication and database work on preview hosts and crawlers; real submissions remain eligible so testing cannot discard genuine leads.
- Cache public settings and homepage content with explicit freshness and retention windows, with admin-save invalidation preserved, to avoid redundant reads without hiding saved changes.
- Keep course instructor identity sourced from saved assignments, not static content or randomly chosen portraits; unassigned courses stay unattributed so fallback content cannot impersonate an instructor.
- Use the shared public instructor query for the directory and profiles, with published assigned courses as teaching evidence; avoid unverified ratings and cached course totals so instructor presentation stays consistent and credible.
- Keep native wallet checkout on server-priced Checkout Elements sessions and validate session ownership, currency, totals, and the complete order set before fulfillment; verify webhook events against Stripe to prevent forged callbacks.
- Keep the audience overview on an administrator-only, date-bounded aggregate RPC; count signups from auth creation, deduplicate authenticated login sessions, and never treat unidentified historical page views as unique people.
- Keep audience quality rules consistent between the server aggregate and legacy-database fallback, label automation exclusions as estimates, and fail rather than present truncated visitor totals.
- Record one internal view per committed public navigation with a persistent anonymous browser identifier and bounded geo lookup; suppress previews, crawlers, and sensitive URL parameters so audience metrics stay meaningful.
- Keep carousel controls outside keyed slide animations and overlap slides in a stable grid track; pause rotation for focus, hidden tabs and reduced motion to prevent disappearing controls and layout jumps.
- Reset the route error boundary on committed navigation so recovery links can render a healthy destination rather than retain a previous page failure.- Save every public enquiry through the shared validated, duplicate-keyed enquiry submission and fire the Lead conversion only for a newly saved row, so retries, failures and test entries never inflate conversions or genuine lead counts.
- Load code-split pages through the shared retrying loader with a time-guarded single reload, so stale deployments recover without reload loops.
- Enquiry alerts are claimed atomically per enquiry with a deterministic message id and record their outcome on the enquiry; only administrators may retry, and only after a failed attempt, so repeated requests never duplicate alerts.
- Course registration GA4 events fire only from the course Register CTA (course id only) and from the shared confirmed-save path for new non-test rows, once per submission id; keeps registration analytics separate from signup and payment.
- Register click Ads reporting uses the existing tag with explicit Ads consent and an exact configured action label, without submission events or enhanced user data; missing labels must never send account-level conversions.
