# 🔄 Meta Ad Library Scraper - Workflow

## How It Works: Step-by-Step

```
┌─────────────────────────────────────────────────────────────────┐
│                    START SCRAPER (npm start)                     │
└─────────────────────────────┬───────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  STEP 1: INITIALIZE                                              │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │ • Launch Puppeteer browser                                 │ │
│  │ • Load stealth plugins (avoid detection)                   │ │
│  │ • Read configuration from .env                             │ │
│  │ • Create export directories                                │ │
│  └────────────────────────────────────────────────────────────┘ │
└─────────────────────────────┬───────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  STEP 2: SEARCH ADS (for each keyword + country)                │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │ Keywords: real estate agent, business coach, etc.          │ │
│  │ Countries: US, CA, GB, AU                                  │ │
│  │                                                            │ │
│  │ Action:                                                    │ │
│  │ • Build Ad Library URL with search parameters             │ │
│  │ • Navigate to Meta Ad Library                             │ │
│  │ • Wait for ads to load                                    │ │
│  └────────────────────────────────────────────────────────────┘ │
└─────────────────────────────┬───────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  STEP 3: COLLECT ADS (scroll & extract)                         │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │ For each ad on the page:                                   │ │
│  │                                                            │ │
│  │ Extract:                                                   │ │
│  │ ✓ Business name                                           │ │
│  │ ✓ Page ID & URL                                           │ │
│  │ ✓ Ad copy                                                 │ │
│  │ ✓ Ad creative (image/video URL)                          │ │
│  │ ✓ Start date                                              │ │
│  │ ✓ Landing page URL                                        │ │
│  │ ✓ Platforms (Facebook/Instagram)                         │ │
│  │ ✓ Media type                                              │ │
│  │                                                            │ │
│  │ • Scroll down to load more ads                            │ │
│  │ • Repeat until max results or end of page                │ │
│  └────────────────────────────────────────────────────────────┘ │
└─────────────────────────────┬───────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  STEP 4: EXTRACT CONTACTS (for each ad)                         │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │ A. Scan ad copy for:                                       │ │
│  │    • Email addresses                                       │ │
│  │    • Phone numbers                                         │ │
│  │    • Social media links                                    │ │
│  │                                                            │ │
│  │ B. Visit landing page:                                     │ │
│  │    • Extract website content                              │ │
│  │    • Find contact page link                               │ │
│  │    • Scrape contact page                                  │ │
│  │    • Extract all links (LinkedIn, Instagram, etc.)        │ │
│  │                                                            │ │
│  │ C. Visit Facebook page:                                    │ │
│  │    • Get follower count                                   │ │
│  │    • Find business category                               │ │
│  │    • Extract website & social links                       │ │
│  │                                                            │ │
│  │ D. Try common contact URLs:                                │ │
│  │    • /contact                                             │ │
│  │    • /contact-us                                          │ │
│  │    • /about                                               │ │
│  └────────────────────────────────────────────────────────────┘ │
└─────────────────────────────┬───────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  STEP 5: SCORE LEAD                                              │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │ Calculate score based on:                                  │ │
│  │                                                            │ │
│  │ 1. Ad Duration (weight: 3x)                               │ │
│  │    90+ days = 3 pts | 60-90 days = 2.5 pts               │ │
│  │                                                            │ │
│  │ 2. Contact Info (weight: 2.5x)                            │ │
│  │    Email = 1.5 pts | LinkedIn = 1 pt | Phone = 0.5 pts   │ │
│  │                                                            │ │
│  │ 3. Content Quality (weight: 2x)                           │ │
│  │    More issues = Higher score (opportunity!)              │ │
│  │                                                            │ │
│  │ 4. Business Size (weight: 1.5x)                           │ │
│  │    5K-50K followers = 3 pts (sweet spot)                  │ │
│  │                                                            │ │
│  │ 5. Active Ads (weight: 2x)                                │ │
│  │    10+ ads = 3 pts | 5-9 ads = 2.5 pts                   │ │
│  │                                                            │ │
│  │ Final Score: 0-10                                         │ │
│  └────────────────────────────────────────────────────────────┘ │
└─────────────────────────────┬───────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  STEP 6: CATEGORIZE LEAD                                         │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │                                                            │ │
│  │  🔥 HOT (Score 7.5-10)                                     │ │
│  │     • Long-running ads (proven ROI)                       │ │
│  │     • Easy to contact (email + LinkedIn)                  │ │
│  │     • Multiple ads (big budget)                           │ │
│  │     • Poor content quality (opportunity!)                 │ │
│  │     → Priority 1: Contact immediately                     │ │
│  │                                                            │ │
│  │  🔶 WARM (Score 5-7.4)                                     │ │
│  │     • Decent ad duration                                  │ │
│  │     • Some contact info                                   │ │
│  │     • Moderate budget indicators                          │ │
│  │     → Priority 2: Contact within 1 week                   │ │
│  │                                                            │ │
│  │  ❄️  COLD (Score 0-4.9)                                    │ │
│  │     • New advertiser or limited info                      │ │
│  │     • Hard to reach                                       │ │
│  │     → Priority 3: Nurture campaign                        │ │
│  │                                                            │ │
│  └────────────────────────────────────────────────────────────┘ │
└─────────────────────────────┬───────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  STEP 7: EXPORT DATA                                             │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │ Export to multiple formats:                                │ │
│  │                                                            │ │
│  │ CSV Files (for CRM import):                               │ │
│  │ • all-leads_YYYY-MM-DD.csv                                │ │
│  │ • hot-leads_YYYY-MM-DD.csv                                │ │
│  │ • warm-leads_YYYY-MM-DD.csv                               │ │
│  │ • cold-leads_YYYY-MM-DD.csv                               │ │
│  │                                                            │ │
│  │ JSON Files (for developers):                              │ │
│  │ • all-leads_YYYY-MM-DD.json                               │ │
│  │ • summary_YYYY-MM-DD.json                                 │ │
│  │                                                            │ │
│  │ Location: ./exports/                                      │ │
│  └────────────────────────────────────────────────────────────┘ │
└─────────────────────────────┬───────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  COMPLETE! 🎉                                                    │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │ Summary Report:                                            │ │
│  │ • Total leads found: 150                                  │ │
│  │ • 🔥 Hot leads: 45                                         │ │
│  │ • 🔶 Warm leads: 68                                        │ │
│  │ • ❄️  Cold leads: 37                                       │ │
│  │ • Average score: 6.2/10                                   │ │
│  │ • Emails found: 82%                                       │ │
│  │ • LinkedIn profiles: 65%                                  │ │
│  └────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
```

---

## 📊 Data Flow Diagram

```
┌──────────────┐
│ Meta Ad      │
│ Library      │──┐
└──────────────┘  │
                  │
                  ├─→ Extract Ad Details
                  │   ├─ Page name
                  │   ├─ Ad copy
                  │   ├─ Start date
                  │   └─ Landing URL
                  │
                  ▼
┌──────────────┐
│ Landing      │
│ Page         │──┐
└──────────────┘  │
                  │
                  ├─→ Extract Contacts
                  │   ├─ Email
                  │   ├─ Phone
                  │   ├─ LinkedIn
                  │   └─ Social media
                  │
                  ▼
┌──────────────┐
│ Facebook     │
│ Page         │──┐
└──────────────┘  │
                  │
                  ├─→ Extract Metrics
                  │   ├─ Follower count
                  │   ├─ Category
                  │   └─ Active ads count
                  │
                  ▼
┌──────────────┐
│ Lead Scorer  │──┐
└──────────────┘  │
                  │
                  ├─→ Calculate Score
                  │   ├─ Ad duration
                  │   ├─ Contact quality
                  │   ├─ Content issues
                  │   ├─ Business size
                  │   └─ Ad budget
                  │
                  ▼
┌──────────────┐
│ Categorize   │
│ & Export     │──┐
└──────────────┘  │
                  │
                  ├─→ Output Files
                  │   ├─ CSV (CRM ready)
                  │   ├─ JSON (raw data)
                  │   └─ Summary report
                  │
                  ▼
          ┌──────────────┐
          │ Your CRM/    │
          │ Outreach     │
          │ Campaign     │
          └──────────────┘
```

---

## 🎯 Lead Processing Example

**Input Ad:**
```
Business: "John's Fitness Studio"
Ad Running: 95 days
Landing Page: johnsfitnessclub.com
```

**Processing Steps:**

1. **Extract Ad Details** ✓
   - Found: Business name, ad copy, start date

2. **Visit Landing Page** ✓
   - Email: john@johnsfitnessclub.com ✓
   - Phone: 555-123-4567 ✓
   - Website: johnsfitnessclub.com ✓

3. **Check Facebook Page** ✓
   - Followers: 12,500 ✓
   - Active ads: 6 ✓

4. **Find LinkedIn** ✓
   - Profile: linkedin.com/in/john-fitness ✓

5. **Analyze Content** ✓
   - Media type: IMAGE (not video) ✓
   - Issues: "Not video content", "Short ad copy" ✓
   - Quality score: 4/10 (opportunity!) ✓

**Lead Score Calculation:**
```
Ad Duration:      95 days → 3.0 pts × 3.0 weight = 9.0
Contact Info:     Email + LinkedIn + Phone + Website → 2.8 pts × 2.5 weight = 7.0
Content Quality:  Poor (opportunity!) → 3.0 pts × 2.0 weight = 6.0
Business Size:    12.5K followers (sweet spot) → 3.0 pts × 1.5 weight = 4.5
Active Ads:       6 ads → 2.5 pts × 2.0 weight = 5.0
────────────────────────────────────────────────────────
Total: 31.5 / 36.0 possible = 8.75/10
```

**Result:**
```
🔥 HOT LEAD
Priority: 1
Category: Hot
Score: 8.8/10

Reasons:
✅ Ads running 3+ months - proven advertiser with ROI
✅ Email & LinkedIn profile found - easy to reach decision maker
🎯 Content opportunity: Not video content, Short ad copy
✅ Ideal business size - established but reachable
✅ Running 6 active ads - significant budget
🎯 Not using video - perfect for our video content services

Action: Contact immediately with video content offer!
```

---

## 🔄 Continuous Operation

The scraper can be scheduled to run periodically:

```
Day 1: Scrape initial leads → Export hot-leads.csv
Day 2: Import to CRM → Start outreach
Day 7: Re-scrape to find new advertisers
Day 14: Update existing leads (still advertising?)
Day 30: Full refresh of all data
```

This ensures you always have the freshest leads! 🚀
