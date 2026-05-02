-- =========================================================
-- StudentAI database schema
-- =========================================================

-- ---------- PROFILES ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  email text not null unique,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Profiles are viewable by authenticated users"
  on public.profiles for select
  to authenticated
  using (true);

create policy "Users can insert their own profile"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id);

-- ---------- SUMMARIES (study cards) ----------
create table public.summaries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  subject text,
  source_text text,
  summary_content text not null,
  questions jsonb default '[]'::jsonb,
  progress integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.summaries enable row level security;

create policy "Users can view their own summaries"
  on public.summaries for select to authenticated
  using (auth.uid() = user_id);

create policy "Users can create their own summaries"
  on public.summaries for insert to authenticated
  with check (auth.uid() = user_id);

create policy "Users can update their own summaries"
  on public.summaries for update to authenticated
  using (auth.uid() = user_id);

create policy "Users can delete their own summaries"
  on public.summaries for delete to authenticated
  using (auth.uid() = user_id);

-- ---------- STUDY PLANS ----------
create table public.study_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  prompt text,
  plan_data jsonb not null default '[]'::jsonb,
  start_date date,
  end_date date,
  created_at timestamptz not null default now()
);

alter table public.study_plans enable row level security;

create policy "Users can view their own plans"
  on public.study_plans for select to authenticated
  using (auth.uid() = user_id);

create policy "Users can create their own plans"
  on public.study_plans for insert to authenticated
  with check (auth.uid() = user_id);

create policy "Users can update their own plans"
  on public.study_plans for update to authenticated
  using (auth.uid() = user_id);

create policy "Users can delete their own plans"
  on public.study_plans for delete to authenticated
  using (auth.uid() = user_id);

-- ---------- CHAT MESSAGES ----------
create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid not null,
  role text not null check (role in ('user','assistant','system')),
  content text not null,
  created_at timestamptz not null default now()
);

alter table public.chat_messages enable row level security;

create policy "Users can view their own messages"
  on public.chat_messages for select to authenticated
  using (auth.uid() = user_id);

create policy "Users can create their own messages"
  on public.chat_messages for insert to authenticated
  with check (auth.uid() = user_id);

create policy "Users can delete their own messages"
  on public.chat_messages for delete to authenticated
  using (auth.uid() = user_id);

-- ---------- updated_at trigger ----------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger summaries_set_updated_at
  before update on public.summaries
  for each row execute function public.set_updated_at();

-- ---------- Auto-create profile on signup ----------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, username, email, full_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)),
    new.email,
    new.raw_user_meta_data->>'full_name'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
