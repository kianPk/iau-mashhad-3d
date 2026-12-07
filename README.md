# نقشه سه‌بعدی دانشگاه آزاد مشهد

نقشهٔ تعاملی سه‌بعدی پردیس قاسم‌آباد — برای پیدا کردن دانشکده‌ها، سلف، پارکینگ و کلاس‌ها بدون سردرگمی توی محوطه.

**کیان زرندی** · [kianPk](https://github.com/kianPk)

نسخهٔ آنلاین: [kianpk.github.io/iau-mashhad-3d](https://kianpk.github.io/iau-mashhad-3d/)

---

## چی کار می‌کنه؟

- محوطهٔ سه‌بعدی پردیس با ساختمان‌های اصلی
- جستجو برای ساختمان، کلاس و نقاط محوطه
- موقعیت من + مسیریابی تا مقصد
- ورود به داخل دانشکدهٔ فنی و مهندسی (طبقات و مسیر اتاق)

## اجرا روی سیستم خودم

```bash
npm install
npm run dev
```

آدرس لوکال: http://localhost:3000

ساخت نسخهٔ نهایی:

```bash
npm run build
npm start
```

## ساختار داده

| مسیر | توضیح |
|------|--------|
| `content/campus/buildings.json` | ساختمان‌ها و footprint |
| `content/campus/pois.json` | نقاط محوطه |
| `content/campus/rooms/` | نقشهٔ داخلی و گراف مسیر |
| `content/campus/roads.json` | خیابان و پیاده‌رو |

بازتولید داخلی‌ها در صورت نیاز: `npm run gen:interiors`

## تکنولوژی

Next.js · React Three Fiber · TypeScript

---

© کیان زرندی — استفادهٔ شخصی و آموزشی از پردیس دانشگاه آزاد اسلامی واحد مشهد
