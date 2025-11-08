/**
 * Meta Ad Library Web Scraper
 * Scrapes ads, extracts contact information, and scores leads
 */

require('dotenv').config();
const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
const fs = require('fs').promises;
const path = require('path');
const { AdScraper } = require('./scrapers/adScraper');
const { ContactExtractor } = require('./scrapers/contactExtractor');
const { LeadScorer } = require('./utils/leadScorer');
const { DataExporter } = require('./utils/dataExporter');
const { logger } = require('./utils/logger');

puppeteer.use(StealthPlugin());

class MetaAdLibraryScraper {
  constructor(config) {
    this.config = config;
    this.browser = null;
    this.adScraper = null;
    this.contactExtractor = null;
    this.leadScorer = new LeadScorer();
    this.dataExporter = new DataExporter(config.exportPath);
    this.allLeads = [];
    this.processedAds = new Set();
  }

  async initialize() {
    try {
      logger.info('Initializing browser...');
      
      this.browser = await puppeteer.launch({
        headless: this.config.headless,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-accelerated-2d-canvas',
          '--disable-gpu',
          '--window-size=1920,1080'
        ]
      });

      this.adScraper = new AdScraper(this.browser, this.config);
      this.contactExtractor = new ContactExtractor(this.browser, this.config);

      logger.info('Browser initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize browser:', error);
      throw error;
    }
  }

  async scrapeAds(searchTerm, country = 'US') {
    try {
      logger.info(`Starting ad scrape for: "${searchTerm}" in ${country}`);
      
      const ads = await this.adScraper.scrapeAdsByKeyword(searchTerm, country);
      logger.info(`Found ${ads.length} ads for "${searchTerm}"`);

      return ads;
    } catch (error) {
      logger.error(`Error scraping ads for "${searchTerm}":`, error);
      return [];
    }
  }

  async processAd(ad) {
    try {
      // Skip if already processed
      if (this.processedAds.has(ad.adId)) {
        logger.info(`Skipping already processed ad: ${ad.adId}`);
        return null;
      }

      logger.info(`Processing ad: ${ad.adId} from ${ad.pageName}`);
      
      // Debug: Log ad structure to understand what data we have
      logger.debug('Ad object structure:', {
        hasPageName: !!ad.pageName,
        hasPageId: !!ad.pageId,
        hasPageUrl: !!ad.pageUrl,
        hasAdCopy: !!ad.adCopy,
        hasLandingPageUrl: !!ad.landingPageUrl,
        pageName: ad.pageName || 'MISSING',
        pageId: ad.pageId || 'MISSING',
        pageUrl: ad.pageUrl || 'MISSING',
        landingPageUrl: ad.landingPageUrl || 'MISSING',
        adCopyLength: ad.adCopy ? ad.adCopy.length : 0,
        adCopyPreview: ad.adCopy ? ad.adCopy.substring(0, 100) : 'MISSING'
      });

      // Extract contacts from landing page and ad details
      const contactInfo = await this.contactExtractor.extractFromAd(ad);
      
      // Debug: Log extracted contact info
      logger.debug('Extracted contact info:', {
        hasEmail: !!contactInfo.email,
        hasPhone: !!contactInfo.phone,
        hasWebsite: !!contactInfo.website,
        email: contactInfo.email || 'NOT FOUND',
        phone: contactInfo.phone || 'NOT FOUND',
        website: contactInfo.website || 'NOT FOUND',
        linkedinProfile: contactInfo.linkedinProfile || 'NOT FOUND',
        instagram: contactInfo.instagram || 'NOT FOUND',
        facebook: contactInfo.facebook || 'NOT FOUND'
      });

      // Calculate ad duration
      const adDuration = this.calculateAdDuration(ad.startDate);

      // Create lead object
      const lead = {
        // Business Info
        businessName: ad.pageName || contactInfo.companyName,
        pageId: ad.pageId,
        pageUrl: ad.pageUrl,
        category: ad.category || 'Unknown',
        
        // Ad Info
        adId: ad.adId,
        adSnapshotUrl: ad.adSnapshotUrl,
        adCopy: ad.adCopy,
        adCreativeUrl: ad.adCreativeUrl,
        callToAction: ad.callToAction,
        landingPageUrl: ad.landingPageUrl,
        adStartDate: ad.startDate,
        adDurationDays: adDuration,
        platforms: ad.platforms,
        mediaType: ad.mediaType,
        
        // Contact Info
        email: contactInfo.email,
        phone: contactInfo.phone,
        website: contactInfo.website,
        linkedinProfile: contactInfo.linkedinProfile,
        linkedinCompany: contactInfo.linkedinCompany,
        instagram: contactInfo.instagram,
        facebook: contactInfo.facebook,
        twitter: contactInfo.twitter,
        
        // Metrics
        activeAdsCount: ad.activeAdsCount || 1,
        followerCount: contactInfo.followerCount,
        
        // Analysis
        contentQuality: this.analyzeContentQuality(ad),
        targetCountry: ad.country,
        
        // Timestamps
        scrapedAt: new Date().toISOString(),
        lastUpdated: new Date().toISOString()
      };

      // Score the lead
      const scoredLead = this.leadScorer.scoreLead(lead);

      // Mark as processed
      this.processedAds.add(ad.adId);

      logger.info(`Processed lead: ${lead.businessName} - Score: ${scoredLead.leadScore}/10 (${scoredLead.leadCategory})`);

      return scoredLead;
    } catch (error) {
      logger.error(`Error processing ad ${ad.adId}:`, error);
      return null;
    }
  }

  calculateAdDuration(startDate) {
    try {
      if (!startDate) return 0;
      
      const start = new Date(startDate);
      const now = new Date();
      const diffTime = Math.abs(now - start);
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      
      return diffDays;
    } catch (error) {
      return 0;
    }
  }

  analyzeContentQuality(ad) {
    const issues = [];
    
    // Check ad copy quality
    if (ad.adCopy && ad.adCopy.length < 50) {
      issues.push('Short ad copy');
    }
    
    if (ad.adCopy && ad.adCopy.toUpperCase() === ad.adCopy) {
      issues.push('All caps copy');
    }
    
    // Check for stock imagery indicators
    if (ad.adCreativeUrl && ad.adCreativeUrl.includes('stock')) {
      issues.push('Possible stock image');
    }
    
    // Video ads are generally higher quality
    if (ad.mediaType !== 'VIDEO' && ad.mediaType !== 'video') {
      issues.push('Not video content');
    }

    return {
      issues,
      qualityScore: Math.max(1, 10 - issues.length * 2)
    };
  }

  async runScraper(keywords, countries) {
    try {
      logger.info('=== Starting Meta Ad Library Scraper ===');
      logger.info(`Keywords: ${keywords.join(', ')}`);
      logger.info(`Countries: ${countries.join(', ')}`);

      await this.initialize();

      for (const country of countries) {
        for (const keyword of keywords) {
          try {
            // Scrape ads
            const ads = await this.scrapeAds(keyword, country);
            
            if (ads.length === 0) {
              logger.warn(`No ads found for "${keyword}" in ${country}`);
              continue;
            }

            // Process each ad
            for (const ad of ads) {
              const lead = await this.processAd(ad);
              
              if (lead) {
                this.allLeads.push(lead);
                
                // Export incrementally (every 10 leads)
                if (this.allLeads.length % 10 === 0) {
                  await this.exportData();
                }
              }

              // Rate limiting - wait between processing ads
              await this.delay(this.config.delayBetweenAds);
            }

            // Wait between keywords
            await this.delay(this.config.delayBetweenSearches);

          } catch (error) {
            logger.error(`Error processing keyword "${keyword}":`, error);
            continue;
          }
        }
      }

      // Final export
      await this.exportData();

      logger.info('=== Scraping Complete ===');
      logger.info(`Total leads found: ${this.allLeads.length}`);
      this.printSummary();

    } catch (error) {
      logger.error('Fatal error in scraper:', error);
    } finally {
      await this.cleanup();
    }
  }

  async exportData() {
    try {
      if (this.allLeads.length === 0) {
        logger.warn('No leads to export');
        return;
      }

      await this.dataExporter.exportToCSV(this.allLeads);
      await this.dataExporter.exportToJSON(this.allLeads);
      
      logger.info(`Exported ${this.allLeads.length} leads`);
    } catch (error) {
      logger.error('Error exporting data:', error);
    }
  }

  printSummary() {
    const hot = this.allLeads.filter(l => l.leadCategory === 'Hot').length;
    const warm = this.allLeads.filter(l => l.leadCategory === 'Warm').length;
    const cold = this.allLeads.filter(l => l.leadCategory === 'Cold').length;

    logger.info('\n=== Lead Summary ===');
    logger.info(`🔥 Hot Leads: ${hot}`);
    logger.info(`🔶 Warm Leads: ${warm}`);
    logger.info(`❄️  Cold Leads: ${cold}`);
    logger.info(`📊 Total: ${this.allLeads.length}`);
  }

  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async cleanup() {
    try {
      if (this.browser) {
        await this.browser.close();
        logger.info('Browser closed');
      }
    } catch (error) {
      logger.error('Error during cleanup:', error);
    }
  }
}

// Main execution
async function main() {
  const config = {
    headless: process.env.HEADLESS === 'true',
    exportPath: process.env.EXPORT_PATH || './exports',
    delayBetweenAds: parseInt(process.env.DELAY_BETWEEN_ADS) || 3000,
    delayBetweenSearches: parseInt(process.env.DELAY_BETWEEN_SEARCHES) || 5000,
    maxResultsPerSearch: parseInt(process.env.MAX_RESULTS_PER_SEARCH) || 100,
    minAdDurationDays: parseInt(process.env.MIN_AD_DURATION_DAYS) || 60,
    enableScreenshots: process.env.ENABLE_SCREENSHOTS === 'true',
    screenshotOnError: process.env.SCREENSHOT_ON_ERROR === 'true',
    waitTimeMultiplier: parseFloat(process.env.WAIT_TIME_MULTIPLIER) || 1.0,
    maxRetries: parseInt(process.env.MAX_RETRIES) || 3
  };

  // Keywords targeting businesses that need content/social media help
  const keywords = [
    'real estate agent',
    'business coach',
    'life coach',
    'fitness coach',
    'online course',
    'ecommerce store',
    'local business',
    'consulting services',
    'digital marketing',
    'personal trainer'
  ];

  // Target countries
  const countries = ['US', 'CA', 'GB', 'AU'];

  const scraper = new MetaAdLibraryScraper(config);
  await scraper.runScraper(keywords, countries);
}

// Run if called directly
if (require.main === module) {
  main().catch(error => {
    logger.error('Unhandled error:', error);
    process.exit(1);
  });
}

module.exports = { MetaAdLibraryScraper };
