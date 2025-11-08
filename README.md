# Meta Ad Library Web Scraper

A comprehensive Node.js web scraper that extracts ads from Meta Ad Library, collects business contact information, and scores leads as Hot, Warm, or Cold based on multiple factors.

## 🎯 What This Does

This scraper helps you find **high-potential leads** for your social media management and content creation business by:

1. **Scraping Meta Ad Library** for active advertisers in specific niches
2. **Extracting Contact Information** from landing pages and business pages
3. **Scoring Leads** based on ad duration, budget indicators, content quality, and contactability
4. **Categorizing Leads** as Hot (🔥), Warm (🔶), or Cold (❄️)
5. **Exporting Data** to CSV and JSON for easy follow-up

## ✨ Features

- 🔍 **Continuous Scraping** - Scrolls through all ad pages automatically
- 📧 **Contact Extraction** - Finds emails, phones, LinkedIn profiles, and social media
- 🎯 **Smart Lead Scoring** - Prioritizes leads most likely to convert
- 📊 **Multiple Export Formats** - CSV and JSON exports organized by category
- 🤖 **Stealth Mode** - Uses puppeteer-stealth to avoid detection
- 📝 **Detailed Logging** - Tracks all scraping activities
- ⚙️ **Highly Configurable** - Customize keywords, countries, and scoring weights

## 📋 Prerequisites

- Node.js 16+ installed
- Chrome/Chromium browser (installed automatically with Puppeteer)
- Basic command line knowledge

## 🚀 Quick Start

### 1. Installation

```bash
# Clone or download this project
cd meta-ad-scraper

# Install dependencies
npm install

# Create your configuration file
cp .env.example .env
```

### 2. Configure Your Search

Edit the `.env` file:

```env
HEADLESS=false              # Set to true to run without browser UI
EXPORT_PATH=./exports       # Where to save results
MAX_RESULTS_PER_SEARCH=100  # Max ads per keyword
MIN_AD_DURATION_DAYS=60     # Only ads running 60+ days
```

### 3. Run the Scraper

```bash
npm start
```

The scraper will:
- Open a browser window
- Search for ads based on your keywords
- Extract contact information from each ad
- Score and categorize leads
- Export results to the `exports` folder

## 📁 Project Structure

```
meta-ad-scraper/
├── index.js                    # Main scraper orchestrator
├── scrapers/
│   ├── adScraper.js           # Ad Library scraping logic
│   └── contactExtractor.js    # Contact info extraction
├── utils/
│   ├── leadScorer.js          # Lead scoring algorithm
│   ├── dataExporter.js        # CSV/JSON export functionality
│   └── logger.js              # Logging utility
├── exports/                   # Generated lead files (created on first run)
├── logs/                      # Application logs (created on first run)
├── package.json
├── .env.example
└── README.md
```

## 🎯 Target Keywords (Customizable)

By default, the scraper targets business owners who need content help:

- Real estate agents
- Business coaches
- Life coaches
- Fitness coaches
- Online course creators
- E-commerce stores
- Local businesses
- Consulting services
- Digital marketers
- Personal trainers

**To modify:** Edit the `keywords` array in `index.js` (line ~305)

## 🌍 Target Countries

Default countries:
- 🇺🇸 United States (US)
- 🇨🇦 Canada (CA)
- 🇬🇧 United Kingdom (GB)
- 🇦🇺 Australia (AU)

**To modify:** Edit the `countries` array in `index.js` (line ~320)

## 📊 Lead Scoring System

Leads are scored on a scale of 0-10 based on:

### Scoring Factors:

1. **Ad Duration (Weight: 3x)**
   - 90+ days = 3 points (proven ROI)
   - 60-90 days = 2.5 points
   - 30-60 days = 2 points
   - Less = lower score

2. **Contact Information (Weight: 2.5x)**
   - Email found = 1.5 points
   - LinkedIn profile = 1 point
   - Phone = 0.5 points
   - Website = 0.3 points

3. **Content Quality (Weight: 2x)**
   - More quality issues = Higher score (bigger opportunity!)
   - Not using video = Bonus points
   - Short ad copy = Bonus points

4. **Business Size (Weight: 1.5x)**
   - 5K-50K followers = 3 points (sweet spot)
   - 1K-5K followers = 2.5 points
   - Too large (100K+) = Lower score

5. **Active Ads Count (Weight: 2x)**
   - 10+ ads = 3 points (big budget)
   - 5-9 ads = 2.5 points
   - 3-4 ads = 2 points

### Lead Categories:

- **🔥 Hot (Score 7.5-10):** High-priority leads with proven budget, easy to reach
- **🔶 Warm (Score 5-7.4):** Qualified leads worth pursuing
- **❄️ Cold (Score 0-4.9):** Lower priority, may need more nurturing

## 📤 Export Files

After scraping, you'll find these files in the `exports/` folder:

### CSV Files (CRM-ready):
- `all-leads_YYYY-MM-DD.csv` - All leads
- `hot-leads_YYYY-MM-DD.csv` - Only hot leads
- `warm-leads_YYYY-MM-DD.csv` - Only warm leads
- `cold-leads_YYYY-MM-DD.csv` - Only cold leads

### JSON Files (for developers):
- `all-leads_YYYY-MM-DD.json`
- `hot-leads_YYYY-MM-DD.json`
- `warm-leads_YYYY-MM-DD.json`
- `cold-leads_YYYY-MM-DD.json`
- `summary_YYYY-MM-DD.json` - Statistics and top opportunities

## 📧 Example Output

```csv
Lead Category,Lead Score,Business Name,Email,Phone,LinkedIn Profile,Website
Hot,8.7,John's Fitness Studio,john@fitness.com,555-1234,linkedin.com/in/john-doe,fitness.com
Warm,6.2,Real Estate Agent Mary,mary@realty.com,,linkedin.com/in/mary-smith,maryrealty.com
```

## 🔧 Advanced Configuration

### Custom Scoring Weights

Edit `utils/leadScorer.js` to adjust scoring weights:

```javascript
this.weights = {
  adDuration: 3,        // Increase for longer-running ads
  contactInfo: 2.5,     // Increase for more contactable leads
  contentQuality: 2,    // Increase for poor content (opportunity)
  businessSize: 1.5,    // Adjust business size preference
  activeAds: 2          // Increase for advertisers with more ads
};
```

### Rate Limiting

To avoid being blocked, adjust delays in `.env`:

```env
DELAY_BETWEEN_ADS=3000        # Wait 3 seconds between processing ads
DELAY_BETWEEN_SEARCHES=5000   # Wait 5 seconds between keyword searches
```

### Headless Mode

For faster scraping without browser UI:

```env
HEADLESS=true
```

## 🛠️ Troubleshooting

### "No ads found"
- Meta Ad Library may be blocking automated access
- Try running with `HEADLESS=false` to see what's happening
- Reduce `MAX_RESULTS_PER_SEARCH`
- Increase delays between requests

### Browser crashes
- Reduce `MAX_RESULTS_PER_SEARCH`
- Close other browser windows
- Restart your computer

### Missing contact information
- Some businesses don't have public contact info
- The scraper does its best, but can't find what doesn't exist
- Consider using additional tools like Hunter.io for email verification

### Ads not loading
- Check your internet connection
- Meta may be rate-limiting you
- Wait a few minutes and try again

## 📈 Best Practices

1. **Start Small** - Test with 1-2 keywords first
2. **Run During Off-Peak Hours** - Less likely to be blocked
3. **Use Realistic Delays** - Don't set delays too low
4. **Review Logs** - Check `logs/` folder for errors
5. **Verify Contacts** - Use email verification tools before outreach
6. **Respect Privacy** - Only use data for legitimate B2B outreach

## 🎯 Next Steps After Scraping

1. **Import to CRM** - Upload CSV to your CRM (HubSpot, Salesforce, etc.)
2. **Verify Emails** - Use Hunter.io or NeverBounce
3. **Enrich Data** - Use Clearbit or FullContact for more info
4. **Start Outreach:**
   - Email: Personalized cold emails
   - LinkedIn: Connection requests with custom notes
   - Phone: Direct calls to hot leads

## 📝 Sample Cold Email Template

```
Subject: Quick question about [Business Name]'s content strategy

Hi [First Name],

I noticed you're running ads on Facebook/Instagram - great to see you investing in growth!

I specialize in creating short-form video content (Reels, TikTok, YouTube Shorts) that helps businesses like yours get more from their ad spend. Many of my clients see 2-3x better engagement when they pair their ads with consistent, high-quality video content.

Would you be open to a quick 15-minute call this week? I'd love to share some ideas specific to [their industry].

Best,
[Your Name]
```

## 🤝 Contributing

Feel free to fork this project and customize it for your needs!

## ⚠️ Legal & Ethical Use

- This scraper is for **legitimate B2B lead generation only**
- Respect Meta's Terms of Service
- Don't abuse rate limits
- Use data responsibly and comply with GDPR/privacy laws
- Implement opt-out mechanisms in your outreach

## 📞 Support

If you encounter issues:
1. Check the `logs/` folder for error details
2. Review this README
3. Make sure all dependencies are installed
4. Try running with DEBUG=true for more info

## 🎉 Success Metrics

Track your results:
- **Scraping Rate:** Ads processed per hour
- **Contact Discovery Rate:** % of ads with email/LinkedIn
- **Lead Quality:** % of Hot leads vs. all leads
- **Response Rate:** % of contacts that respond to outreach
- **Conversion Rate:** % that become clients

---

**Built for social media managers who want to work smarter, not harder.** 🚀

Happy lead hunting! 🎯
