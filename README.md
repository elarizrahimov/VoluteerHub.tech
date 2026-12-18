# Volunteer Hub

React və Vite əsasında qurulmuş Azərbaycan dilində könüllülük və imkanlar platforması.

## Başlatmaq

```bash
npm install
npm run dev
npm run build
```

## Supabase qoşulması

1. Supabase layihəsi yaradın.
2. Layihə kökündə `.env.example` faylını `.env` adı ilə kopyalayın və Supabase Project URL ilə anon/public açarını daxil edin. `.env` Git-ə daxil edilmir; açarı kodda və ya paylaşılan materiallarda yerləşdirməyin.
3. Supabase Dashboard → SQL Editor bölməsində `supabase/schema.sql` faylının məzmununu icra edin. Bu fayl cədvəlləri, profil trigger-ini, RLS qaydalarını, Storage bucket/policy-lərini və üç demo elanı yaradır.
4. Supabase Auth-da öz hesabınızı yaradın. Sonra `schema.sql`-in sonundakı `admin@example.com` dəyərini həmin e-poçtla əvəz edib bu sətri SQL Editor-də ayrıca icra edin:

```sql
update public.profiles p set role='admin' from auth.users u where p.id=u.id and u.email='admin@example.com';
```

İlk dəfə SQL-i icra etməzdən əvvəl də e-poçtu dəyişə bilərsiniz; istifadəçi hesabı mövcud olduqda yeniləmə rolunu admin edir.

Supabase açarları olmadıqda və ya xidmətə qoşulmadıqda elanlar lokal demo məlumatlarından yüklənir və səhifədə Azərbaycan dilində xəbərdarlıq göstərilir. Demo elanlar `is_demo` sahəsi ilə işarələnir; canlı elanlarla qarışdırılmır.

## Production deploy (Netlify / Vercel)

Hər iki xidmət üçün repository-ni qoşun və bu parametrləri istifadə edin:

| Parametr | Dəyər |
| --- | --- |
| Build command | `npm run build` |
| Output / publish directory | `dist` |
| Framework | Vite (Vercel) |

Netlify SPA routing üçün `public/_redirects`, Vercel üçün layihə kökündəki `vercel.json` istifadə olunur. Hər ikisi daxili səhifələri `index.html`-ə yönləndirir; React Router naməlum URL-lər üçün öz 404 səhifəsini saxlayır.

Deploy platformasının Environment Variables bölməsinə `VITE_SUPABASE_URL` və `VITE_SUPABASE_ANON_KEY` əlavə edin. Dəyərləri repository-yə, README-yə və ya client koduna yazmayın. `.env` lokal faylı Git-dən kənarda saxlanılır. Deploy-dan sonra hər iki dəyişəni təyin etdikdə yeni build başladın.

### Supabase production addımları

1. Yeni Supabase layihəsində `supabase/schema.sql`-i SQL Editor-də icra edin.
2. Mövcud Supabase bazası varsa `supabase/production_hardening.sql`-i SQL Editor-də icra edin. Bu migration `is_demo` sütununu əlavə edir, nümunə elanları işarələyir və public program SELECT policy-ni yalnız `status='active'` elanları ilə məhdudlaşdırır. Migration məlumat silmir.
3. Supabase Auth → URL Configuration-də **Site URL**-i production domenə, **Redirect URLs**-i production origin-ə (`https://your-domain.example/**`) uyğun təyin edin. Preview mühitində ayrıca etibarlı preview URL-ləri əlavə edin. Doğru domen məlum olandan sonra `og:url` də əlavə edilə bilər; bu repoda saxta domen yoxdur.
4. Email təsdiq məktubunu yoxlamaq üçün Auth → Email Templates və SMTP/proyekt parametrlərini yoxlayın. Mövcud tətbiq qeydiyyat zamanı custom redirect təyin etmir, ona görə Site URL-dən istifadə edilir.

Production domeni məlum olduqda `index.html`-dəki `og:image` dəyərini həmin domenlə tam URL-ə çevirin və `og:url` əlavə edin. Favicon və sosial paylaşım şəkli layihədə mövcud, lokal brend materiallarıdır.

### RLS baxışı (repository-dəki schema)

| Cədvəl | RLS | SELECT | INSERT | UPDATE | DELETE |
| --- | --- | --- | --- | --- | --- |
| `profiles` | Aktiv | Öz profili və admin | Client üçün policy yoxdur; Auth trigger-i yaradır | Öz məlumatı, adi istifadəçi rolunu dəyişə bilmir; admin | Policy yoxdur |
| `organizations` | Aktiv | Hamı | Admin | Admin | Admin |
| `programs` | Aktiv | `status='active'` elanlar, admin bütün elanları görə bilər | Admin | Admin | Admin |
| `applications` | Aktiv | Öz müraciəti və admin | Öz `user_id`-si, ilkin status `gözləyir`; unikal user/program | Admin | Policy yoxdur |
| `saved_programs` | Aktiv | Öz qeydləri | Öz `user_id`-si | Policy yoxdur | Öz qeydləri |

`storage.objects` üçün proqram örtüyü və təşkilat loqosu bucket-lərində public SELECT, admin INSERT/UPDATE/DELETE policy-ləri var. `is_admin()` və profil trigger-i `SECURITY DEFINER` funksiyalarıdır; trigger yeni Auth hesabı üçün profili yaradır.

Bu, repository-dəki SQL-in statik baxışıdır; canlı Supabase project-ə qoşulub policy-lərin tətbiq olunduğunu yoxlamaq mümkün olmadı. Mövcud project üçün migration-ı tətbiq edib Dashboard → Database → Policies bölməsində təsdiqləyin.

## Local production yoxlaması

```bash
npm install
npm run build
npm run preview
```

Build nəticəsi `dist/` qovluğudur. Preview-də səhifələri birbaşa açın və refresh edin: `/imkan/asan-gonullu`, `/admin`, `/kabinet`, `/daxil-ol`, `/qeydiyyat`, `/layiheler`, `/tedbirler`, `/haqqimizda`. Authentication və rol yoxlamaları əvvəlki kimi route qoruması və Supabase RLS ilə aparılır.

## Əsas qovluqlar

```text
src/context/       Sessiya, seçilmişlər və bildirişlər
src/data/          Lokal demo elanları
src/lib/           Supabase client
src/pages/         Kabinet və admin paneli
src/services/      Elan, auth, müraciət və admin sorğuları
supabase/schema.sql Cədvəllər, RLS, Storage və seed
```

## Təhlükəsiz çoxrollu sistem (yeni)

Yeni imkanlar `supabase/migrations/security_and_users.sql` migration-ında hazırlanıb. Canlı bazaya tətbiq edilməyib. Əvvəlcə bazanın backup-ını yaradın, sonra Supabase Dashboard → **SQL Editor** bölməsində `supabase/schema.sql` və (mövcud layihədə lazımdırsa) `supabase/production_hardening.sql` artıq tətbiq olunubsa, `supabase/migrations/security_and_users.sql`-i bir dəfə icra edin. Migration mövcud elanları və profilləri silmir; admin cədvəlləri və təşkilat sahibini qorumaq üçün silmə məhdudiyyətləri tətbiq edir.

İlk admini əvvəlki kimi SQL Editor-də təyin edin (e-poçtu dəyişin):

```sql
update public.profiles p
set role = 'admin'
from auth.users u
where p.id = u.id and u.email = 'admin@example.com';
```

### Təşkilat qeydiyyatı və elanların moderasiyası

- Təşkilat müraciəti `/teskilat-qeydiyyati` ünvanındadır. Qeydiyyat metadatası Auth trigger-i vasitəsilə `pending` təşkilat və `organization_private` əlaqə sətri yaradır.
- Təşkilat təsdiqlənənədək elan əlavə edə bilməz. Təsdiqdən sonra `/teskilat-paneli` səhifəsindən elan yarada, redaktə və silə, öz elanlarına gələn müraciətləri görə bilər.
- Təsdiqlənmiş etibarlı təşkilatın yeni elanı avtomatik aktiv olur; digər təşkilatların elanları admin baxışınadək `pending` qalır.
- Təşkilatın e-poçt/telefon məlumatları `organization_private` cədvəlində saxlanılır. İctimai `organizations` oxunuşunda bu əlaqə məlumatları açılmır.
- Admin əməliyyatları `/admin` və TOTP `/admin/2fa` üzərindən aparılır. Admin RLS və Edge Function əməliyyatları AAL2 sessiyası tələb edir.

### Edge Functions deploy və secrets

Supabase CLI ilə layihəni linkləyin, sonra deploy edin:

```bash
supabase link --project-ref YOUR_PROJECT_REF
supabase functions deploy auth-login
supabase functions deploy admin-user-actions
supabase functions deploy delete-own-account
```

Function secrets bölməsində `APP_ORIGIN` dəyərini production origin-ə, məsələn `https://sizin-domen.az` yazın (sonunda `/` olmadan). `SUPABASE_URL`, `SUPABASE_ANON_KEY` və `SUPABASE_SERVICE_ROLE_KEY` yalnız Supabase Edge Function mühitində olmalıdır; service role açarını heç vaxt frontend `.env`-ə, `VITE_` dəyişəninə və ya Git-ə yazmayın. `supabase/config.toml` `auth-login`-də JWT gateway yoxlamasını söndürür, çünki bu funksiya giriş etməmiş çağırılmalı və özü atomik limit yoxlamasını tətbiq etməlidir; admin və hesab silmə funksiyalarında JWT yoxlaması aktivdir. Edge giriş funksiyası şifrəni yalnız HTTPS ilə Supabase Auth-a ötürür, saxlamır və loglamır. E-poçt ünvanı cədvəldə deyil, SHA-256 heşi ilə 5 uğursuz cəhddən sonra 60 saniyəlik blok üçün istifadə olunur.

```bash
supabase secrets set APP_ORIGIN=https://sizin-domen.az
```

Local development üçün `APP_ORIGIN=http://localhost:5173` təyin edin. Supabase Auth Dashboard → Authentication → Rate Limits-də mövcud Auth limitini də saxlayın. Edge Function limiti e-poçt heşi üzrə beş uğursuz parol yoxlamasından sonra tətbiq edilir; Auth limitini əlavə ümumi qoruma qatı kimi saxlayın.

### E-poçt təsdiqi və VolunteerHub göndərən adı

`supabase/templates/confirm-signup.html`-i Supabase Dashboard → Authentication → Email Templates → **Confirm signup** mətn sahəsinə yerləşdirin. Subject: `VolunteerHub — E-poçt ünvanınızı təsdiqləyin`. Authentication → SMTP Settings-də öz domeninizdə təsdiqlənmiş göndərən ünvanı və SMTP provider-in host/port/user/password məlumatlarını daxil edin, **Sender name** sahəsini `VolunteerHub` seçin. Saxta göndərən ünvanı istifadə etməyin. Authentication → URL Configuration-də Site URL və Redirect URLs-ə production domenini, preview mühitini və `/sifre-yenile` redirect ünvanını əlavə edin. Email confirmation aktiv qalsın. SMTP provider və domen məlumatı yalnız sizdə olduğuna görə bu parametrlər Dashboard-da əl ilə tamamlanmalıdır.

Supabase Dashboard → Authentication → Sign In / Providers → Email bölməsində minimum şifrə uzunluğunu 8, tələb olunan simvol tiplərini kiçik hərf, böyük hərf, rəqəm və xüsusi simvol olaraq konfiqurasiya edin. Tətbiq xüsusi simvol kimi `!@#$%^&*` yoxlayır. Dashboard həmçinin Auth-un öz password policy və sızmış şifrə yoxlamalarını tətbiq edə bilər.

Giriş limiti Auth-dan əvvəl server tərəfdə hesab heşi üzrə yoxlanır. Uğursuz cəhd sayı müxtəlif cihazlarda ortaq saxlanır; browser timer yalnız istifadəçiyə qalan vaxtı göstərir.

### Admin TOTP MFA

Admin hesabı ilə daxil olduqda `/admin/2fa` səhifəsində QR kodu Authenticator tətbiqi ilə skan edin və 6 rəqəmli kodla təsdiqləyin. AAL2 alınmadan admin paneli, RLS admin sorğuları və admin Edge əməliyyatları açılmır. Admin hesabının MFA faktorunu itirmə ehtimalına görə Supabase təşkilatında əlavə etibarlı owner saxlayın.

### Məxfilik və jurnal

`/mexfilik` və `/istifade-sertleri` qeydiyyat formasında məcburi razılıqla əlaqələndirilir. Hər iki sənədin versiyası və razılıq vaxtı `privacy_consents` cədvəlində saxlanılır. Fəaliyyət qeydlərində şifrə, token və mesaj mətni saxlanılmır. Fəaliyyət logları 12 ay saxlanır. Supabase-də `pg_cron` aktivləşdirildikdən sonra SQL Editor-də aşağıdakı planlaşdırmanı qura bilərsiniz:

```sql
select cron.schedule('volunteerhub-activity-cleanup', '0 3 * * *', $$select public.cleanup_old_activity_logs();$$);
```

### Netlify başlıqları

`netlify.toml` CSP və təhlükəsizlik başlıqlarını verir; mövcud `public/_redirects` SPA qaydası dəyişdirilməyib. CSP cari Google Fonts və Supabase domenlərini əhatə edir. Yeni xarici şəkil/font/API domeni əlavə etsəniz, CSP-də yalnız həmin konkret mənbəni əlavə edin. Production domeninə deploy etdikdən sonra brauzerin developer tools bölməsində policy xətası olmadığını yoxlayın.

### Tətbiq edilmiş və xarici mühitdə yoxlanmalı hissələr

Frontend build local olaraq yoxlanıla bilər. Bu çalışma Supabase Dashboard, SMTP provider və canlı project secrets-ə qoşulmayıb; buna görə SQL migration-ı, Edge Functions, SMTP sender adı, mail çatdırılmasını, AAL2, RLS və live login limiti deployment-dən sonra ayrıca yoxlanmalıdır. `auth-login` Function JWT yoxlamasız olduğundan onu yalnız public login işi üçün saxlayın və `APP_ORIGIN` dəyərini dəqiq production origin-ə kilidləyin. SQL migration-dan əvvəl backup götürün; migration-ı canlı bazaya tətbiq etməzdən əvvəl staging layihədə yoxlamaq tövsiyə olunur.
