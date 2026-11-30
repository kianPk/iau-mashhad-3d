# نقشه سه‌بعدی پردیس دانشگاه آزاد مشهد

نقشهٔ تعاملی سه‌بعدی **پردیس قاسم‌آباد** برای پیدا کردن ساختمان‌ها، طبقات و کلاس‌ها.

## اجرا

```bash
npm install
npm run dev
```

باز کنید: [http://localhost:3000](http://localhost:3000)

## ساخت تولید

```bash
npm run build
npm start
```

## دادهٔ پردیس

- `content/campus/buildings.json` — ساختمان‌ها و footprint
- `content/campus/pois.json` — نقاط محوطه
- `content/campus/rooms/*.json` — نقشه داخلی + گراف مسیر
- بازتولید داخلی‌ها: `npm run gen:interiors`

## قابلیت‌ها

- محوطهٔ سه‌بعدی با ساختمان‌های اصلی پردیس
- جستجوی کلاس / ساختمان / POI
- ورود به داخل، سوییچ طبقه، هایلایت اتاق و مسیر آبی
- UI فارسی RTL و موبایل‌فرندلی
