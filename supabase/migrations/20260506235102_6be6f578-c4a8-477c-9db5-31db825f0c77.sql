
-- Project files table
CREATE TABLE public.project_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  path text NOT NULL,
  content text NOT NULL DEFAULT '',
  language text,
  size_bytes integer NOT NULL DEFAULT 0,
  source text NOT NULL DEFAULT 'manual', -- 'upload' | 'github' | 'manual' | 'ai'
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, path)
);

CREATE INDEX idx_project_files_project ON public.project_files(project_id);

ALTER TABLE public.project_files ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own project files" ON public.project_files
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users insert own project files" ON public.project_files
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own project files" ON public.project_files
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users delete own project files" ON public.project_files
  FOR DELETE USING (auth.uid() = user_id);

CREATE TRIGGER trg_project_files_updated_at
  BEFORE UPDATE ON public.project_files
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Per-project GitHub PAT (encrypted at rest by Supabase)
CREATE TABLE public.project_secrets (
  project_id uuid PRIMARY KEY REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  github_token text,
  github_repo text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.project_secrets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own project secrets" ON public.project_secrets
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users upsert own project secrets" ON public.project_secrets
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own project secrets" ON public.project_secrets
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users delete own project secrets" ON public.project_secrets
  FOR DELETE USING (auth.uid() = user_id);

-- Storage bucket for raw uploads (zip archives, large binaries)
INSERT INTO storage.buckets (id, name, public) VALUES ('project-uploads', 'project-uploads', false)
  ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Users read own uploads" ON storage.objects
  FOR SELECT USING (bucket_id = 'project-uploads' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Users upload own files" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'project-uploads' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Users delete own uploads" ON storage.objects
  FOR DELETE USING (bucket_id = 'project-uploads' AND auth.uid()::text = (storage.foldername(name))[1]);
