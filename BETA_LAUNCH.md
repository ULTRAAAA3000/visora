# Открытая бета Visora — что сделано и что осталось руками

Заменяет устаревший `LAUNCH_READINESS.md` (писался до ухода с Paddle).

## Что работает от и до

Регистрация (email + Google, Turnstile) → профиль и API-ключ создаются
автоматически → шаблоны (30+ пресетов и свои HTML/Tailwind) → превью в
редакторе → рендер через API → массовая генерация из CSV/XLSX (до 500
строк, ZIP) → история рендеров → вебхуки. Free-план: 500 рендеров на 30
дней, с бейджем Visora.

## Исправлено в рамках подготовки к бете

- `/admin` больше не выкидывает админа на `/dashboard` при первой загрузке
  (гонка между инициализацией сессии и проверкой `is_admin`).
- Адрес рендер-API теперь по умолчанию `https://api.visor-a.com`, если
  `VITE_RENDER_API_URL` не задан в Pages. Раньше без этой переменной
  молча ломались превью, bulk, форма контактов, watermark и аналитика.
  Платёжный код этим не затронут.
- Устаревшие названия тарифов Pro/Agency в доках и поиске заменены на
  реальные Growth/Scale.
- В футере «Templates gallery» вёл на `/signup` — теперь на `/templates`,
  добавлены ссылки на доки, гайд и changelog.
- Убраны нерабочие кнопки «‹ ›» в hero, добавлен бейдж Beta в шапке.

## Осознанно не трогали

- Оплата (крипта / банковский перевод) и всё, что с ней связано.
- Юридические страницы: `/privacy`, `/terms`, `/refund`.

## Руками перед объявлением беты

1. **Cloudflare Pages → Settings → Variables**: проверить
   `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_TURNSTILE_SITE_KEY`,
   `VITE_GA_MEASUREMENT_ID` (для GA4). `VITE_RENDER_API_URL` теперь
   опционален для всего, кроме платежей.
2. **Supabase → Authentication → URL Configuration**: Site URL
   `https://visor-a.com`, Redirect URLs включают `https://visor-a.com/**`.
3. **Supabase → Auth → Email templates**: вставить шаблоны из
   `supabase/email-templates/`.
4. **Google Search Console**: после деплоя заново отправить
   `https://visor-a.com/sitemap.xml` и запросить индексацию новых страниц.
5. Пройти руками: регистрация → рендер пресета → bulk из CSV на 3 строки.
6. Фоновое видео в hero грузится с чужого CloudFront
   (`d8j0ntlcm91z4.cloudfront.net`). Если оно пропадёт — hero станет
   чёрным. Лучше перезалить его в R2 или в `public/`.
