
CREATE TYPE public.user_role AS ENUM ('CLIENT','FREELANCER');
CREATE TYPE public.project_status AS ENUM ('DRAFT','PENDING_FUNDING','FUNDED','COMPLETED','TERMINATED','DISPUTED');
CREATE TYPE public.milestone_status AS ENUM ('PENDING','FUNDED','SUBMITTED','REVISION_REQUESTED','APPROVED','AUTO_APPROVED','RELEASED','DISPUTED');
CREATE TYPE public.ledger_entry_type AS ENUM ('FUND_RECEIVED','MILESTONE_RELEASED','PLATFORM_FEE','PAYOUT_INITIATED','PAYOUT_SUCCEEDED','PAYOUT_FAILED','REFUND_INITIATED','REFUND_SUCCEEDED','DISPUTE_OPENED');
CREATE TYPE public.event_type AS ENUM ('PROJECT_CREATED','FUNDING_LINK_CREATED','PROJECT_FUNDED','MILESTONE_SUBMITTED','MILESTONE_APPROVED','MILESTONE_REVISION_REQUESTED','MILESTONE_REJECTED','MILESTONE_AUTO_APPROVED','MILESTONE_RELEASED','TERMINATION_PROPOSED','TERMINATION_CONFIRMED','DISPUTE_OPENED','BANK_UPDATED');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  name text NOT NULL DEFAULT '',
  role public.user_role,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX profiles_email_key ON public.profiles (lower(email));
GRANT SELECT ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own profile readable" ON public.profiles FOR SELECT TO authenticated USING (id = auth.uid());

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r text := NEW.raw_user_meta_data->>'role';
BEGIN
  INSERT INTO public.profiles (id, email, name, role)
  VALUES (
    NEW.id, lower(NEW.email),
    left(coalesce(NULLIF(NEW.raw_user_meta_data->>'name',''), NEW.raw_user_meta_data->>'full_name', split_part(NEW.email,'@',1)), 120),
    CASE WHEN r IN ('CLIENT','FREELANCER') THEN r::public.user_role ELSE NULL END
  ) ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TABLE public.legacy_users (
  legacy_id uuid PRIMARY KEY,
  email text NOT NULL,
  name text NOT NULL,
  role public.user_role NOT NULL,
  auth_user_id uuid,
  claimed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX legacy_users_email_key ON public.legacy_users (lower(email));
GRANT ALL ON public.legacy_users TO service_role;
ALTER TABLE public.legacy_users ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.bank_details (
  user_id uuid PRIMARY KEY,
  account_holder_name text NOT NULL,
  account_number_enc text NOT NULL,
  account_number_last4 text NOT NULL,
  ifsc text NOT NULL,
  bank_name text NOT NULL,
  razorpay_fund_account_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.bank_details TO service_role;
ALTER TABLE public.bank_details ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  status public.project_status NOT NULL DEFAULT 'DRAFT',
  total_amount_paise bigint NOT NULL,
  client_id uuid NOT NULL,
  freelancer_id uuid NOT NULL,
  payment_link_id text,
  payment_link_url text,
  provider_payment_id text,
  termination_proposal jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.projects (client_id);
CREATE INDEX ON public.projects (freelancer_id);
GRANT SELECT ON public.projects TO authenticated;
GRANT ALL ON public.projects TO service_role;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "parties read projects" ON public.projects FOR SELECT TO authenticated
  USING (client_id = auth.uid() OR freelancer_id = auth.uid());

CREATE OR REPLACE FUNCTION public.is_project_party(_project uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.projects p WHERE p.id = _project AND (p.client_id = auth.uid() OR p.freelancer_id = auth.uid()))
$$;

CREATE TABLE public.milestones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  amount_paise bigint NOT NULL,
  status public.milestone_status NOT NULL DEFAULT 'PENDING',
  order_index int NOT NULL,
  revision_count int NOT NULL DEFAULT 0,
  deliverable_url text,
  deliverable_key text,
  submit_note text,
  revision_note text,
  submitted_at timestamptz,
  approved_at timestamptz,
  released_at timestamptz,
  due_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.milestones (status, submitted_at);
CREATE INDEX ON public.milestones (project_id);
GRANT SELECT ON public.milestones TO authenticated;
GRANT ALL ON public.milestones TO service_role;
ALTER TABLE public.milestones ENABLE ROW LEVEL SECURITY;
CREATE POLICY "parties read milestones" ON public.milestones FOR SELECT TO authenticated USING (public.is_project_party(project_id));

CREATE TABLE public.ledger_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  milestone_id uuid REFERENCES public.milestones(id),
  type public.ledger_entry_type NOT NULL,
  amount_paise bigint NOT NULL,
  provider_ref text,
  idempotency_key text,
  meta jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.ledger_entries (project_id, created_at);
GRANT SELECT ON public.ledger_entries TO authenticated;
GRANT ALL ON public.ledger_entries TO service_role;
ALTER TABLE public.ledger_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "parties read ledger" ON public.ledger_entries FOR SELECT TO authenticated USING (public.is_project_party(project_id));

CREATE TABLE public.project_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  actor_id uuid,
  type public.event_type NOT NULL,
  message text NOT NULL,
  meta jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.project_events (project_id, created_at);
GRANT SELECT ON public.project_events TO authenticated;
GRANT ALL ON public.project_events TO service_role;
ALTER TABLE public.project_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "parties read events" ON public.project_events FOR SELECT TO authenticated USING (public.is_project_party(project_id));

CREATE TABLE public.processed_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  event_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, event_id)
);
GRANT ALL ON public.processed_events TO service_role;
ALTER TABLE public.processed_events ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.idempotency_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  project_id uuid REFERENCES public.projects(id) ON DELETE CASCADE,
  response jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.idempotency_keys TO service_role;
ALTER TABLE public.idempotency_keys ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.waitlist_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  role public.user_role NOT NULL,
  name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (email, role)
);
GRANT ALL ON public.waitlist_entries TO service_role;
ALTER TABLE public.waitlist_entries ENABLE ROW LEVEL SECURITY;
