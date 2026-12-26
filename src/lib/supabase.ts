/**
 * Supabase Integration Pathway
 * ----------------------------
 * PesaWave is architected to drop directly into Supabase Auth + PostgreSQL.
 * Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your environment to activate
 * persistent cloud accounts and Row-Level Security tables.
 *
 * Never hardcode service_role keys in frontend code.
 */
export interface SupabaseConfigStatus {
  configured: boolean;
  url: string | null;
}

export function getSupabaseClientStatus(): SupabaseConfigStatus {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  const configured = Boolean(url && anonKey && url.startsWith('https://'));
  return {
    configured,
    url: configured ? url! : null,
  };
}

export const SUPABASE_SCHEMA_SQL = `-- Optional PesaWave Supabase PostgreSQL Schema
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone text not null,
  county text default 'Nairobi',
  role text default 'user' check (role in ('user', 'admin')),
  status text default 'active' check (status in ('active', 'suspended')),
  created_at timestamptz default now()
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  reference text unique not null,
  type text not null check (type in ('deposit', 'withdrawal')),
  method text not null,
  amount numeric(12,2) not null check (amount > 0),
  fee numeric(12,2) default 0,
  net_amount numeric(12,2) not null,
  phone text not null,
  status text not null check (status in ('pending', 'pay_offline', 'completed', 'failed')),
  environment text not null default 'demo' check (environment in ('demo', 'live')),
  provider_message text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);`;
