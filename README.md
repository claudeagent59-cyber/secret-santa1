1. Supabase > SQL editor: run supabase.sql
2. Put keys in src/config.js (or GitHub repo secrets SUPABASE_URL / SUPABASE_ANON_KEY)
3. Push to GitHub > Actions > Build APK > download artifact "squad-secret-santa" (app-debug.apk)
Local: npm i && npm run build && npx cap add android && npx cap sync && cd android && ./gradlew assembleDebug
