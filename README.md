# Marketify AI — Meta Ads Agency in Delhi Landing Page

Production-ready Meta Ads (Facebook & Instagram Advertising) landing page built for **Marketify AI**, organized in a clean flat Vercel root structure with **Direct WhatsApp Lead Capture (`+91 9899592588`)** and Google Ads / GTM conversion tracking.

---

## Folder Structure

```text
├── api/
│   └── submit-lead.js                       # Optional Vercel Serverless email handler
├── .env.example                             # Environment variables template (optional if enabling SMTP)
├── .gitignore
├── 404.html                                 # Custom Marketify AI 404 page
├── index.html                               # Main Meta Ads Agency in Delhi landing page
├── main.js                                  # Form validation, WhatsApp redirect, FAQ, tabs, GTM tracking
├── marketify-ai-favicon.png                 # Official Marketify AI favicon (192x192)
├── marketify-ai-meta-ads-delhi-og.png       # Open Graph sharing banner (1200x630)
├── meta-ads-campaign-strategy-delhi.svg     # Targeting & conversion flow visual
├── package.json
├── privacy-policy.html
├── README.md
├── robots.txt
├── sitemap.xml
├── styles.css
├── terms-and-conditions.html
└── vercel.json                              # Clean URLs, rewrites & security headers
```

---

## Deploy Live via GitHub + Vercel

1. Push all files in this folder to a GitHub repository.
2. Open [vercel.com/new](https://vercel.com/new), import your GitHub repository, keep **Framework Preset: `Other`**, and click **Deploy**.
3. Your landing page works immediately at `/` and `/meta-ads-agency-in-delhi/` with zero environment variables needed — form submissions validate cleanly, fire `meta_ads_lead_submit` in `dataLayer`, and open WhatsApp (`+91 9899592588`) with all lead details pre-filled.
