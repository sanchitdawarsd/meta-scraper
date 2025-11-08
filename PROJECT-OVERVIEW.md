# 🎯 Meta Ad Library Web Scraper - Complete Package

## 📦 What You've Got

A **production-ready** web scraper that finds high-quality leads for your social media management business by:

1. ✅ Scraping Meta Ad Library for active advertisers
2. ✅ Extracting contact information (emails, phones, LinkedIn profiles)
3. ✅ Scoring leads as Hot, Warm, or Cold
4. ✅ Exporting to CRM-ready CSV files

---

## 📁 Project Structure

```
meta-ad-scraper/
│
├── 📄 README.md              ← Full documentation (read this!)
├── 📄 QUICK-START.md         ← Get started in 5 minutes
├── 📄 WORKFLOW.md            ← How the scraper works (visual)
│
├── 📄 index.js               ← Main scraper orchestrator
├── 📄 package.json           ← Dependencies
├── 📄 .env.example           ← Configuration template
├── 📄 .gitignore            ← Git ignore file
│
├── 📁 scrapers/
│   ├── adScraper.js         ← Scrapes Meta Ad Library
│   └── contactExtractor.js  ← Extracts contact info from websites
│
├── 📁 utils/
│   ├── leadScorer.js        ← Lead scoring algorithm
│   ├── dataExporter.js      ← CSV/JSON export
│   └── logger.js            ← Logging system
│
└── 📁 test/
    └── test-scraper.js      ← Test script
```

---

## 🚀 Quick Installation

```bash
# 1. Extract the archive
tar -xzf meta-ad-scraper.tar.gz
cd meta-ad-scraper

# 2. Install dependencies
npm install

# 3. Create config
cp .env.example .env

# 4. Run!
npm start
```

---

## 🎯 What This Scraper Does

### 1. Finds Active Advertisers
- Searches Meta Ad Library by keyword
- Targets specific countries (US, CA, GB, AU)
- Filters for long-running ads (60+ days)

### 2. Extracts Contact Info
- **Emails** - From ad copy, landing pages, contact pages
- **Phone Numbers** - From websites and ad content
- **LinkedIn Profiles** - Both personal and company pages
- **Social Media** - Instagram, Facebook, Twitter
- **Websites** - Business websites

### 3. Scores Each Lead (0-10)
Based on:
- **Ad Duration** - Longer = proven ROI
- **Contact Availability** - More contacts = easier to reach
- **Content Quality** - Poor quality = opportunity for you!
- **Business Size** - 5K-50K followers = sweet spot
- **Active Ads** - More ads = bigger budget

### 4. Categories Leads
- 🔥 **Hot (7.5-10)** - Contact immediately
- 🔶 **Warm (5-7.4)** - Contact within 1 week
- ❄️ **Cold (0-4.9)** - Long-term nurture

### 5. Exports Clean Data
- `hot-leads_DATE.csv` ← Import to CRM
- `warm-leads_DATE.csv`
- `cold-leads_DATE.csv`
- `all-leads_DATE.csv`
- `summary_DATE.json` ← Statistics

---

## 💡 Perfect For Finding:

✅ Real estate agents running ads (need video tours)
✅ Business coaches with poor content (need professional videos)
✅ Fitness trainers advertising (need workout content)
✅ E-commerce stores (need product videos)
✅ Local businesses expanding online (need content strategy)
✅ Course creators (need promotional content)

---

## 📊 Example Output

**Hot Lead CSV:**
```csv
Lead Category,Lead Score,Business Name,Email,Phone,LinkedIn Profile,Website
Hot,8.7,John's Fitness,john@fitness.com,555-1234,linkedin.com/in/john,fitness.com
Hot,8.3,Real Estate Pro,mary@realty.com,,linkedin.com/in/mary,maryrealty.com
```

**Summary JSON:**
```json
{
  "totalLeads": 150,
  "byCategory": {
    "hot": 45,
    "warm": 68,
    "cold": 37
  },
  "averageScore": 6.2,
  "contactability": {
    "withEmail": 123,
    "withLinkedIn": 98,
    "withPhone": 67
  }
}
```

---

## 🎓 How to Use Your Leads

### Step 1: Import Hot Leads to CRM
- HubSpot, Salesforce, Pipedrive, etc.
- Use `hot-leads_DATE.csv`

### Step 2: Verify Emails
- Hunter.io - Find/verify emails
- NeverBounce - Check email validity
- ZeroBounce - Clean email list

### Step 3: Enrich Data (Optional)
- Clearbit - Company information
- FullContact - Contact details
- LinkedIn Sales Navigator - More context

### Step 4: Start Outreach

**Email Template:**
```
Subject: Quick thought about [Business Name]'s content

Hi [First Name],

I noticed you're running ads on Facebook/Instagram - 
that's great! I saw [specific observation about their ad].

I help businesses like yours create scroll-stopping short-form 
content (Reels, TikTok, Shorts) that amplifies your ad performance. 
Most clients see 2-3x better engagement.

Would you be open to a quick 15-min call to discuss?

[Your Name]
```

**LinkedIn Approach:**
1. Send connection request (no message)
2. Wait 2-3 days
3. Send personalized note
4. Offer free value (content audit, sample reel)

---

## 🔧 Customization Guide

### Change Target Keywords
Edit `index.js` line ~305:
```javascript
const keywords = [
  'your keyword here',
  'another keyword',
  // Add more
];
```

### Change Target Countries  
Edit `index.js` line ~320:
```javascript
const countries = ['US', 'CA', 'GB', 'AU', 'AE', 'IN'];
```

### Adjust Scoring Weights
Edit `utils/leadScorer.js` line ~10:
```javascript
this.weights = {
  adDuration: 3,      // Favor long-running ads
  contactInfo: 2.5,   // Favor findable contacts
  contentQuality: 2,  // Favor poor content (opportunity)
  businessSize: 1.5,  // Business size preference
  activeAds: 2        // Favor high-budget advertisers
};
```

---

## ⚙️ Configuration Options (.env)

```env
# Browser
HEADLESS=false              # true = no browser window (faster)
DEBUG=false                 # true = verbose logging

# Performance
DELAY_BETWEEN_ADS=3000      # Wait time between ads (ms)
DELAY_BETWEEN_SEARCHES=5000 # Wait time between searches (ms)

# Filters
MAX_RESULTS_PER_SEARCH=100  # Max ads per keyword
MIN_AD_DURATION_DAYS=60     # Only long-running ads
```

---

## 📈 Expected Results

### Typical Run (1 keyword, 1 country):
- **Time:** 15-30 minutes
- **Ads Found:** 50-100
- **Leads with Email:** 60-80%
- **Hot Leads:** 30-40%

### Full Run (10 keywords, 4 countries):
- **Time:** 4-6 hours
- **Ads Found:** 500-1000
- **Quality Leads:** 300-500
- **Hot Leads:** 100-150

---

## 🚨 Important Notes

### Legal & Ethical
- ✅ Use for legitimate B2B lead generation only
- ✅ Respect Meta's Terms of Service
- ✅ Don't abuse rate limits
- ✅ Comply with GDPR/privacy laws
- ✅ Provide opt-out in your outreach

### Technical Limitations
- ⚠️ Meta may rate-limit you (use realistic delays)
- ⚠️ Not all businesses have public contact info
- ⚠️ Some ads may not have landing pages
- ⚠️ Follower counts are estimates

### Best Practices
- ✅ Start with 1-2 keywords to test
- ✅ Run during off-peak hours
- ✅ Use headless mode after testing
- ✅ Check logs if issues occur
- ✅ Verify emails before outreach

---

## 🆘 Troubleshooting

### "No ads found"
→ Check internet connection
→ Try HEADLESS=false to see browser
→ Meta may be rate-limiting

### Browser crashes
→ Reduce MAX_RESULTS_PER_SEARCH
→ Close other applications
→ Restart computer

### Missing contacts
→ Some businesses hide contact info
→ Use Hunter.io to find emails
→ Search LinkedIn manually

### Rate limited
→ Wait 30-60 minutes
→ Increase delays in .env
→ Consider using VPN

---

## 📚 Documentation Files

1. **README.md** - Complete documentation
2. **QUICK-START.md** - 5-minute setup guide
3. **WORKFLOW.md** - Visual workflow diagrams
4. **This file** - Project overview

---

## 🎯 Success Metrics to Track

- ✅ Ads scraped per hour
- ✅ Contact discovery rate (% with email)
- ✅ Lead quality (% hot leads)
- ✅ Outreach response rate
- ✅ Conversion to clients

---

## 🚀 Next Steps

1. [ ] Install dependencies (`npm install`)
2. [ ] Configure .env file
3. [ ] Run test (`npm test`)
4. [ ] Run first scrape (`npm start`)
5. [ ] Import hot leads to CRM
6. [ ] Verify emails
7. [ ] Start outreach
8. [ ] Track results
9. [ ] Iterate and improve

---

## 💼 Your Business Use Case

**You offer:**
- Social media management
- Short-form content creation
- Content strategy
- Video editing
- Audience growth

**This scraper finds:**
- Active advertisers (proven budget)
- Poor content quality (opportunity)
- Reachable decision makers (emails, LinkedIn)
- Right-sized businesses (5K-50K followers)
- Multiple ad campaigns (serious about growth)

**Perfect match!** 🎯

---

## 🎉 You're Ready!

Everything you need is in this package:
- ✅ Complete scraper code
- ✅ Lead scoring system
- ✅ Export functionality
- ✅ Documentation
- ✅ Test scripts
- ✅ Configuration examples

**Time to find your next clients!** 🚀

---

## 📞 Getting Help

If you run into issues:
1. Check the `logs/` folder
2. Read README.md thoroughly
3. Run with `DEBUG=true`
4. Review WORKFLOW.md for understanding

---

**Built for social media managers who want results, not excuses.** 💪

Good luck! 🍀
