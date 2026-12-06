CREATE TABLE public.secret_santa_users (
  username TEXT PRIMARY KEY, password_hash TEXT, receiver_name TEXT UNIQUE,
  updated_at TIMESTAMPTZ DEFAULT NOW());
INSERT INTO public.secret_santa_users (username) VALUES
 ('Mirette'),('Jessica'),('Ereny'),('Lavy'),('Candy'),('Maria'),('Talin'),('Jounir')
ON CONFLICT (username) DO NOTHING;
ALTER PUBLICATION supabase_realtime ADD TABLE public.secret_santa_users;

-- Lock the table: hashes are never readable by the anon key. All access goes through RPCs.
ALTER TABLE public.secret_santa_users ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.ss_status()
RETURNS TABLE(username text, has_pw boolean, taken text)
LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$
  SELECT username, password_hash IS NOT NULL, receiver_name FROM secret_santa_users ORDER BY username; $$;

CREATE OR REPLACE FUNCTION public.ss_auth(u text, h text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r secret_santa_users;
BEGIN
  SELECT * INTO r FROM secret_santa_users WHERE username=u FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok',false); END IF;
  IF r.password_hash IS NULL THEN
    UPDATE secret_santa_users SET password_hash=h, updated_at=now() WHERE username=u;
  ELSIF r.password_hash<>h THEN RETURN jsonb_build_object('ok',false);
  END IF;
  RETURN jsonb_build_object('ok',true,'receiver',r.receiver_name);
END $$;

-- Atomic draw. Server picks the receiver (random, never self, never taken, never deadlocks).
CREATE OR REPLACE FUNCTION public.ss_spin(u text, h text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r secret_santa_users; pick text; other text; free text[]; n int;
BEGIN
  LOCK TABLE secret_santa_users IN EXCLUSIVE MODE;
  SELECT * INTO r FROM secret_santa_users WHERE username=u AND password_hash=h;
  IF NOT FOUND THEN RAISE EXCEPTION 'bad credentials'; END IF;
  IF r.receiver_name IS NOT NULL THEN RETURN r.receiver_name; END IF;
  SELECT array_agg(username) INTO free FROM secret_santa_users
    WHERE username<>u AND username NOT IN (SELECT receiver_name FROM secret_santa_users WHERE receiver_name IS NOT NULL);
  IF free IS NULL THEN RAISE EXCEPTION 'no one left'; END IF;
  SELECT count(*) INTO n FROM secret_santa_users WHERE receiver_name IS NULL;
  IF n=2 THEN -- anti-deadlock: don't leave the last giver with only themselves
    SELECT username INTO other FROM secret_santa_users WHERE receiver_name IS NULL AND username<>u;
    IF other = ANY(free) AND array_length(free,1)=2 THEN pick:=other; END IF;
  END IF;
  IF pick IS NULL THEN pick := free[1+floor(random()*array_length(free,1))::int]; END IF;
  UPDATE secret_santa_users SET receiver_name=pick, updated_at=now() WHERE username=u;
  RETURN pick;
END $$;
GRANT EXECUTE ON FUNCTION ss_status, ss_auth, ss_spin TO anon;
