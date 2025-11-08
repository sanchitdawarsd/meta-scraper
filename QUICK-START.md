# 🚀 QUICK SETUP GUIDE - Meta Ad Library Scraper

## Installation (5 minutes)

### Step 1: Install Dependencies
```bash
cd meta-ad-scraper
npm install
```

This will install:
- Puppeteer (browser automation)
- Puppeteer Stealth (avoid detection)
- CSV Writer (export functionality)
- All other required packages

### Step 2: Create Configuration
```bash
cp .env.example .env
```

### Step 3: (Optional) Edit Configuration
Open `.env` and customize:
```env
HEADLESS=false                    # See browser while scraping
MAX_RESULTS_PER_SEARCH=100       # Ads per keyword
MIN_AD_DURATION_DAYS=60          # Only long-running ads
```

### Step 4: Run the Scraper!
```bash
npm start
```

## 📊 What Happens Next?

1. **Browser Opens** - You'll see Chrome/Chromium launch
2. **Ads Load** - Scraper visits Meta Ad Library for each keyword
3. **Data Extraction** - For each ad, it:
   - Captures ad details
   - Visits landing page
   - Extracts contact info (email, phone, LinkedIn)
   - Scores the lead
4. **Export** - Creates CSV/JSON files in `exports/` folder

## 📁 Where to Find Your Leads

After scraping completes, check:
```
exports/
├── hot-leads_2025-11-08.csv      ← START HERE! 🔥
├── warm-leads_2025-11-08.csv     ← Good prospects
├── cold-leads_2025-11-08.csv     ← Lower priority
├── all-leads_2025-11-08.csv      ← Everything
└── summary_2025-11-08.json       ← Statistics
```

## 🎯 Customize Your Search

### Change Target Keywords
Edit `index.js` around line 305:
```javascript
const keywords = [
  'real estate agent',    // Change these
  'business coach',       // to your target
  'fitness coach',        // niches
  // Add more...
];
```

### Change Target Countries
Edit `index.js` around line 320:
```javascript
const countries = ['US', 'CA', 'GB', 'AU'];  // Modify as needed
```

### Adjust Lead Scoring
Edit `utils/leadScorer.js` line 10:
```javascript
this.weights = {
  adDuration: 3,      // Increase to favor long-running ads
  contactInfo: 2.5,   // Increase to favor findable contacts
  contentQuality: 2,  // Increase to favor poor content (opportunity!)
  businessSize: 1.5,  // Adjust business size preference
  activeAds: 2        // Increase to favor high-budget advertisers
};
```

## 🧪 Test First (Recommended)

Run a quick test before full scrape:
```bash
npm test
```

Or test with actual scraping (5 ads only):
```bash
node test/test-scraper.js --scrape
```

## 💡 Pro Tips

### Tip 1: Start Small
First run: Use 1-2 keywords and 1 country to test

### Tip 2: Run at Off-Peak Times
Less likely to be rate-limited

### Tip 3: Realistic Delays
Don't set delays too low or Meta may block you

### Tip 4: Use Headless Mode for Speed
After testing, set `HEADLESS=true` in `.env`

### Tip 5: Check Logs
If something goes wrong, check `logs/` folder

## 🔥 Next Steps After Scraping

### 1. Import Hot Leads to CRM
Upload `hot-leads_DATE.csv` to:
- HubSpot
- Salesforce
- Pipedrive
- Google Sheets

### 2. Verify Emails
Use tools like:
- Hunter.io
- NeverBounce
- ZeroBounce

### 3. Enrich Data
Get more info with:
- Clearbit
- FullContact
- LinkedIn Sales Navigator

### 4. Start Outreach
**Email Template:**
```
Subject: Quick thought about [Business Name]'s video content

Hi [First Name],

Saw you're running ads on Meta - smart move!

I noticed [specific observation about their content].

I help businesses like yours create scroll-stopping video 
content that pairs perfectly with paid ads. My clients 
typically see 2-3x better engagement.

Open to a quick 15-min call this week?

[Your Name]
[Your Company]
```

**LinkedIn Approach:**
1. Send connection request
2. Wait 2-3 days
3. Send personalized message
4. Offer free value (audit, sample reel)

## ⚠️ Troubleshooting

### "No ads found"
- Try `HEADLESS=false` to see what's happening
- Check internet connection
- Meta may be rate-limiting you

### Browser crashes
- Reduce `MAX_RESULTS_PER_SEARCH`
- Close other apps
- Restart computer

### Missing contact info
- Some businesses hide contact info
- Try searching their domain with Hunter.io
- Check LinkedIn directly

### Rate limited
- Wait 30 minutes
- Increase `DELAY_BETWEEN_SEARCHES`
- Use VPN if needed

## 📞 Need Help?

1. Check `logs/` for error details
2. Re-read README.md
3. Try running with `DEBUG=true`

## 🎉 Success Checklist

- [ ] Installed dependencies
- [ ] Created .env file
- [ ] Ran test successfully
- [ ] Scraped first batch of leads
- [ ] Exported to CSV
- [ ] Imported hot leads to CRM
- [ ] Started outreach

---

**You're ready to find your next clients! 🚀**

Remember: Quality over quantity. Focus on hot leads first!
