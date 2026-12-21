-- Guest checkout sessions, instructor metadata on get_career_roadmaps,
-- and affiliate attribution preservation on instalment payment agreements.
-- NOTE: Do not apply to production until reviewed and approved.

BEGIN;

-- 1. Include assigned instructor details in get_career_roadmaps (side-effect-free).
--    Unassigned courses return instructor: null so no fallback can impersonate an instructor.
CREATE OR REPLACE FUNCTION public.get_career_roadmaps(p_slugs text[])
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id,
    'slug', c.slug,
    'title', c.title,
    'description', c.description,
    'category', c.category,
    'price', c.price,
    'discount_price', c.discount_price,
    'duration_weeks', c.duration_weeks,
    'duration_hours', c.duration_hours,
    'thumbnail_url', c.thumbnail_url,
    'start_date', c.start_date,
    'instructor', CASE
      WHEN i.id IS NOT NULL THEN jsonb_build_object(
        'id', i.id,
        'name', i.name,
        'role', i.role,
        'avatar_url', i.avatar_url
      )
      ELSE NULL
    END,
    'modules', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'title', m.title,
        'order_index', m.order_index,
        'month', coalesce(m.roadmap_month, substring(m.title from '(?i)^\s*month\s*([1-3])\M')::smallint),
        'lessons', coalesce((SELECT jsonb_agg(l.title ORDER BY l.order_index NULLS LAST) FROM lessons l WHERE l.module_id = m.id), '[]'::jsonb)
      ) ORDER BY m.order_index)
      FROM modules m WHERE m.course_id = c.id), '[]'::jsonb)
  )), '[]'::jsonb)
  FROM courses c
  LEFT JOIN instructors i ON i.id = c.instructor_id
  WHERE c.is_published AND c.slug = ANY (p_slugs[1:10]);
$$;
REVOKE ALL ON FUNCTION public.get_career_roadmaps(text[]) FROM public;
GRANT EXECUTE ON FUNCTION public.get_career_roadmaps(text[]) TO anon, authenticated;

-- 2. Preserve affiliate and UTM attribution metadata on instalment agreements.
ALTER TABLE public.course_payment_agreements
  ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb;

-- Allow optional metadata on agreement creation without breaking existing 7-argument callers.
CREATE OR REPLACE FUNCTION public.create_course_payment_agreement(
  p_user_id uuid,
  p_course_ids uuid[],
  p_currency text,
  p_total_minor bigint,
  p_schedule jsonb,
  p_deadline timestamptz,
  p_terms_version text,
  p_metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE result uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));
  IF EXISTS(
    SELECT 1 FROM public.course_payment_agreements
    WHERE user_id = p_user_id
      AND course_ids && p_course_ids
      AND status IN ('pending', 'active', 'overdue')
  ) THEN
    RAISE EXCEPTION 'Payment agreement already exists';
  END IF;
  INSERT INTO public.course_payment_agreements(
    user_id, course_ids, currency, total_minor, schedule, final_deadline, terms_version, metadata
  )
  VALUES(
    p_user_id, p_course_ids, p_currency, p_total_minor, p_schedule, p_deadline, p_terms_version, coalesce(p_metadata, '{}'::jsonb)
  )
  RETURNING id INTO result;
  RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.create_course_payment_agreement(uuid, uuid[], text, bigint, jsonb, timestamptz, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_course_payment_agreement(uuid, uuid[], text, bigint, jsonb, timestamptz, text, jsonb) TO service_role;

-- 3. Update settle_course_installment so each verified instalment payment also creates
--    an idempotent completed order record carrying affiliate_code & UTM metadata.
--    This invokes trg_automation_on_order_paid -> record_affiliate_referral() using
--    the existing approved affiliate commission rules with zero duplicate commissions.
CREATE OR REPLACE FUNCTION public.settle_course_installment(p_payment_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
  p public.course_payment_installments;
  a public.course_payment_agreements;
  paid bigint;
  cid uuid;
  v_factor numeric;
  v_major numeric;
  v_order_ref text;
  v_course_count integer;
  v_per_course numeric;
BEGIN
  SELECT * INTO p FROM public.course_payment_installments WHERE id = p_payment_id FOR UPDATE;
  IF p.id IS NULL THEN RAISE EXCEPTION 'Payment missing'; END IF;
  IF p.status = 'paid' THEN RETURN; END IF;
  SELECT * INTO a FROM public.course_payment_agreements WHERE id = p.agreement_id FOR UPDATE;
  UPDATE public.course_payment_installments SET status = 'paid', paid_at = now() WHERE id = p.id;
  SELECT COALESCE(sum(amount_minor), 0) INTO paid
    FROM public.course_payment_installments
    WHERE agreement_id = a.id AND status = 'paid';
  UPDATE public.course_payment_agreements
    SET amount_paid_minor = paid,
        status = CASE
          WHEN paid >= total_minor THEN 'completed'
          WHEN now() >= final_deadline THEN 'overdue'
          ELSE 'active'
        END
    WHERE id = a.id;

  v_factor := CASE
    WHEN upper(a.currency) IN ('BIF','CLP','DJF','GNF','JPY','KMF','KRW','MGA','PYG','RWF','VND','VUV','XAF','XOF','XPF') THEN 1
    ELSE 100
  END;
  v_major := round(p.amount_minor::numeric / v_factor, 2);
  v_course_count := GREATEST(1, COALESCE(array_length(a.course_ids, 1), 1));
  v_per_course := round(v_major / v_course_count, 2);

  FOREACH cid IN ARRAY a.course_ids LOOP
    INSERT INTO public.enrollments(user_id, course_id, payment_status, access_expires_at)
    VALUES(a.user_id, cid, 'confirmed', CASE WHEN paid >= a.total_minor THEN NULL ELSE a.final_deadline END)
    ON CONFLICT(user_id, course_id) DO UPDATE SET
      payment_status = 'confirmed',
      access_expires_at = CASE WHEN paid >= a.total_minor THEN NULL ELSE a.final_deadline END;

    -- Idempotent order record per verified instalment payment so receipts, financial ledgers,
    -- refunds, and affiliate commissions reconcile through the existing orders pipeline.
    v_order_ref := CASE
      WHEN v_course_count = 1 THEN p.reference
      ELSE p.reference || '--' || left(cid::text, 8)
    END;
    IF NOT EXISTS (SELECT 1 FROM public.orders WHERE reference = v_order_ref) THEN
      INSERT INTO public.orders(
        user_id, course_id, reference, amount, currency, status,
        payment_gateway, paystack_reference, stripe_session_id, metadata
      ) VALUES (
        a.user_id,
        cid,
        v_order_ref,
        v_per_course,
        a.currency,
        'completed',
        p.gateway,
        CASE WHEN p.gateway = 'paystack' THEN p.provider_id ELSE NULL END,
        CASE WHEN p.gateway = 'stripe' THEN p.provider_id ELSE NULL END,
        coalesce(a.metadata, '{}'::jsonb) || jsonb_build_object(
          'payment_option', 'installments',
          'agreement_id', a.id,
          'installment_payment_id', p.id,
          'installment_number', p.number,
          'installment_count', jsonb_array_length(a.schedule)
        )
      );
    END IF;
  END LOOP;

  IF paid >= a.total_minor THEN
    INSERT INTO public.certificates(user_id, course_id, verification_code)
    SELECT e.user_id, e.course_id, upper(substring(replace(gen_random_uuid()::text, '-', ''), 1, 12))
    FROM public.enrollments e
    WHERE e.user_id = a.user_id AND e.course_id = ANY(a.course_ids) AND e.is_completed = true
    ON CONFLICT(user_id, course_id) DO NOTHING;
  END IF;

  DELETE FROM public.cart_items WHERE user_id = a.user_id AND course_id = ANY(a.course_ids);
END $$;
REVOKE ALL ON FUNCTION public.settle_course_installment(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.settle_course_installment(uuid) TO service_role;

-- 4. Server-only guest checkout sessions table (tracks anonymous purchase intent,
--    server-validated pricing/schedule, affiliate/UTM attribution, and idempotent settlement).
CREATE TABLE IF NOT EXISTS public.guest_checkout_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text NOT NULL UNIQUE,
  access_token_hash text NOT NULL,
  course_id uuid NOT NULL REFERENCES public.courses(id),
  plan text NOT NULL CHECK (plan IN ('full', 'installment_2', 'installment_4')),
  currency text NOT NULL,
  gateway text NOT NULL CHECK (gateway IN ('paystack', 'stripe')),
  total_minor bigint NOT NULL CHECK (total_minor > 0),
  payable_today_minor bigint NOT NULL CHECK (payable_today_minor > 0),
  schedule jsonb,
  final_deadline timestamptz,
  customer_name text NOT NULL,
  customer_email text NOT NULL,
  customer_country text NOT NULL,
  customer_phone text,
  terms_version text NOT NULL,
  affiliate_code text,
  utm jsonb NOT NULL DEFAULT '{}'::jsonb,
  provider_session_id text,
  authorization_url text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'failed', 'expired')),
  user_id uuid,
  order_id uuid REFERENCES public.orders(id),
  agreement_id uuid REFERENCES public.course_payment_agreements(id),
  installment_payment_id uuid REFERENCES public.course_payment_installments(id),
  activation_state text CHECK (activation_state IN ('authenticated_user', 'existing_account_linked', 'new_account_invited')),
  confirmation_email_sent_at timestamptz,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_guest_checkout_sessions_email ON public.guest_checkout_sessions (lower(customer_email), created_at DESC);
CREATE INDEX IF NOT EXISTS idx_guest_checkout_sessions_provider ON public.guest_checkout_sessions (provider_session_id) WHERE provider_session_id IS NOT NULL;

ALTER TABLE public.guest_checkout_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.guest_checkout_sessions FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.guest_checkout_sessions TO service_role;

-- Helper to look up an existing auth user id by normalized email (service_role only).
CREATE OR REPLACE FUNCTION public.find_auth_user_id_by_email(p_email text)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = auth, public AS $$
  SELECT id FROM auth.users WHERE lower(email) = lower(btrim(p_email)) LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.find_auth_user_id_by_email(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.find_auth_user_id_by_email(text) TO service_role;

COMMIT;
