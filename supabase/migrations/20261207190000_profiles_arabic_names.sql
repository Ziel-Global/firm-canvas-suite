ALTER TABLE public.profiles
  ADD COLUMN full_name_ar TEXT;

UPDATE public.profiles
SET full_name_ar = CASE full_name
  WHEN 'Firm Super Admin' THEN 'مدير النظام الأعلى للمكتب'
  WHEN 'Shahmeer Fawwad' THEN 'شه مير فواد'
  WHEN 'Talha' THEN 'طلحة'
  WHEN 'Rafael Nadal' THEN 'رافائيل نادال'
  WHEN 'Test1' THEN 'مستخدم تجريبي ١'
  WHEN 'Test2' THEN 'مستخدم تجريبي ٢'
  WHEN 'New User1' THEN 'مستخدم جديد ١'
  WHEN 'Junior lawyer' THEN 'محامٍ مبتدئ'
  WHEN 'support' THEN 'الدعم الفني'
  WHEN 'Mujhtaba' THEN 'مجتبى'
  ELSE full_name_ar
END
WHERE role <> 'client';

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_staff_arabic_name_required
  CHECK (
    role = 'client'
    OR (full_name_ar IS NOT NULL AND length(btrim(full_name_ar)) > 0)
  );
