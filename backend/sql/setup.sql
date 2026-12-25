begin;
create role skillsathi_api login noinherit nobypassrls;
grant usage on schema public, auth to skillsathi_api;
grant execute on function auth.uid() to skillsathi_api;

create table public.profiles (
 id uuid primary key references auth.users on delete cascade,
 full_name text not null default '',
 email text,
 preferred_language text not null default 'English',
 created_at timestamptz not null default now()
);
create table public.skills (
 id uuid primary key default gen_random_uuid(),
 skill_name text unique not null,
 description text not null,
 category text not null,
 created_at timestamptz not null default now()
);
insert into public.skills(skill_name, description, category) values
 ('Spoken English','Practise everyday conversations.','Language'),
 ('Python Fundamentals','Write and debug introductory Python programs.','Programming'),
 ('Interview Communication','Practise structured interview answers.','Career');

create table public.learner_goals (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles on delete cascade,
 skill_id uuid not null references public.skills,
 goal_title text not null check(trim(goal_title)<>''),
 goal_description text,
 target_level text not null,
 current_level text,
 status text not null default 'active' check(status in ('active','paused','completed')),
 created_at timestamptz not null default now(),
 unique(user_id,skill_id,id)
);
create table public.learning_paths (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null,
 skill_id uuid not null,
 goal_id uuid not null,
 foreign key(user_id,skill_id,goal_id) references public.learner_goals(user_id,skill_id,id) on delete cascade,
 path_title text not null,
 learning_objectives jsonb not null check(jsonb_typeof(learning_objectives)='array'),
 recommended_steps jsonb not null check(jsonb_array_length(recommended_steps)>0),
 completed_steps integer not null default 0 check(completed_steps between 0 and jsonb_array_length(recommended_steps)),
 status text not null default 'active' check(status in ('active','paused','completed')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table public.sessions (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null,
 skill_id uuid not null,
 goal_id uuid not null,
 foreign key(user_id,skill_id,goal_id) references public.learner_goals(user_id,skill_id,id) on delete cascade,
 session_type text not null check(session_type in ('assessment','lesson','practice','interview')),
 status text not null default 'active' check(status in ('active','completed')),
 started_at timestamptz not null default now(),
 completed_at timestamptz,
 check((status='completed')=(completed_at is not null)),
 unique(user_id,id)
);
create table public.attempts (
 id uuid primary key default gen_random_uuid(),
 session_id uuid not null,
 user_id uuid not null,
 foreign key(user_id,session_id) references public.sessions(user_id,id) on delete cascade,
 activity_type text not null,
 submitted_text text, transcript text, submitted_code text,
 check(num_nonnulls(submitted_text,transcript,submitted_code)>0),
 created_at timestamptz not null default now(),
 unique(user_id,id)
);
create table public.evaluations (
 id uuid primary key default gen_random_uuid(),
 attempt_id uuid not null unique,
 user_id uuid not null,
 foreign key(user_id,attempt_id) references public.attempts(user_id,id) on delete cascade,
 overall_score numeric not null check(overall_score between 0 and 100),
 rubric_scores jsonb not null check(jsonb_typeof(rubric_scores)='object'),
 strengths jsonb not null, improvement_areas jsonb not null, evidence jsonb not null,
 feedback text not null, next_recommendation text not null,
 created_at timestamptz not null default now()
);
create table public.progress_events (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles on delete cascade,
 skill_id uuid not null references public.skills,
 event_type text not null, event_data jsonb not null,
 created_at timestamptz not null default now()
);
create index goals_history on public.learner_goals(user_id,created_at desc);
create index path_goal on public.learning_paths(user_id,skill_id,goal_id);
create index session_goal on public.sessions(user_id,skill_id,goal_id);
create index attempt_history on public.attempts(user_id,session_id,created_at);
create index event_history on public.progress_events(user_id,created_at desc);
create index skill_history on public.progress_events(user_id,skill_id,created_at desc);

do $$
declare t text;
begin
 foreach t in array array['profiles','skills','learner_goals','learning_paths','sessions','attempts','evaluations','progress_events'] loop
   execute format('alter table public.%I enable row level security',t);
   execute format('revoke all on public.%I from public, anon, authenticated',t);
   execute format('grant select on public.%I to authenticated, skillsathi_api',t);
   if t='skills' then
     create policy catalogue on public.skills for select to authenticated, skillsathi_api using(true);
   else
     execute format('grant insert on public.%I to skillsathi_api',t);
     execute format('create policy own_rows on public.%I to authenticated, skillsathi_api using (%I=(select auth.uid()))',
                    t,case when t='profiles' then 'id' else 'user_id' end);
   end if;
 end loop;
end $$;
grant update(full_name,email,preferred_language) on public.profiles to skillsathi_api;
grant update(goal_title,goal_description,target_level,current_level,status) on public.learner_goals to skillsathi_api;
grant update(status,completed_steps,updated_at) on public.learning_paths to skillsathi_api;
grant update(status,completed_at) on public.sessions to skillsathi_api;
commit;
