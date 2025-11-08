# 👋 START HERE - Meta Ad Library Scraper

Welcome! This is your complete web scraper for finding high-quality leads.

## 📖 Quick Navigation

### 🚀 New User? Start Here:
1. **[PROJECT-OVERVIEW.md](PROJECT-OVERVIEW.md)** ← Read this first (5 min)
2. **[QUICK-START.md](QUICK-START.md)** ← Installation & setup (5 min)
3. **[README.md](README.md)** ← Full documentation (15 min)

### 📊 Want to Understand How It Works?
- **[WORKFLOW.md](WORKFLOW.md)** ← Visual workflow diagrams

### 🛠️ Ready to Install?
```bash
npm install
cp .env.example .env
npm start
```

### 📁 Key Files:
- `index.js` - Main scraper
- `scrapers/adScraper.js` - Ad scraping logic
- `scrapers/contactExtractor.js` - Contact extraction
- `utils/leadScorer.js` - Lead scoring algorithm
- `package.json` - Dependencies

### 📤 Where Your Data Goes:
- `exports/hot-leads_DATE.csv` ← Import to CRM
- `exports/warm-leads_DATE.csv`
- `exports/summary_DATE.json` ← Statistics

### 🧪 Test Before Full Run:
```bash
npm test
# or
node test/test-scraper.js --scrape
```

---

## ⚡ 30-Second Quickstart

```bash
cd meta-ad-scraper
npm install
cp .env.example .env
npm start
```

Then check `exports/` folder for your leads!

---

## 🎯 What This Does

Finds businesses running Meta ads who need your services:
1. ✅ Scrapes Meta Ad Library
2. ✅ Extracts contact info (email, phone, LinkedIn)
3. ✅ Scores leads (Hot/Warm/Cold)
4. ✅ Exports to CSV for your CRM

**Perfect for:** Social media managers, content creators, video editors

---

## 📞 Need Help?

1. Read the docs (they're comprehensive!)
2. Check `logs/` folder for errors
3. Run with `DEBUG=true` for more info

---

**Ready? Let's find your next clients! 🚀**
