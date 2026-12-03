# Owned Supabase backend

The browser build uses `config/supabase-public.json`, independently of the
Lovable-managed environment. That file contains a public browser key only;
secret and service-role keys must never be added to it.

The destination project is `jhrytvbpxftwpasqdybk`. Google OAuth goes directly
through this project's Auth service. Apple sign-in stays hidden until its
provider is configured. Public presentation caches are scoped to the project.

The December 2 export was reconciled into 110 tables: 83,919 records,
including 355 users, 35 courses and 409 enrollments. All table counts matched,
82 foreign keys passed validation, and 24 public storage objects matched their
source hashes. Recovery records are stored privately outside this repository.
The previously deferred private storage files are not part of that transfer.

Frontend hosting and database hosting are separate. The published build
now connects the frontend to the owned project; it does not move DNS or cancel
Lovable Cloud. Do not delete the original project as part of publishing.

GitHub synchronizes application code, not records between databases. Admin
changes made through the published application write to the owned project.
Future SQL migrations and Edge Functions must also be applied explicitly to
that project. Do not restore old exports over a database receiving live writes.

Paystack now has an enabled endpoint on the owned project. Its signed ping
succeeded. The same handler routes verified bootcamp events to the existing
bootcamp handler. Stripe endpoint configuration remains pending: the saved
restricted key returned HTTP 403 for webhook administration.

Gemini and Resend remain inactive by the owner's earlier instruction. Email
delivery/SMTP, private storage, Stripe notifications and the scheduled Drive
backup need separate verification before retiring the source services completely.

Google login completes against the owned project. Its account chooser still
shows the Supabase callback hostname; Google Auth Platform branding and brand
verification must be completed to display the company name there.
