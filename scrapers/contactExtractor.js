/**
 * Contact Extractor Module
 * Extracts contact information from landing pages and Facebook pages
 */

const { logger } = require('../utils/logger');

class ContactExtractor {
  constructor(browser, config) {
    this.browser = browser;
    this.config = config;
    
    // Regex patterns for contact extraction
    this.patterns = {
      email: /([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z0-9_-]+)/gi,
      phone: /(\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/g,
      linkedin: /linkedin\.com\/(?:in|company)\/([a-zA-Z0-9_-]+)/gi,
      instagram: /instagram\.com\/([a-zA-Z0-9._]+)/gi,
      twitter: /twitter\.com\/([a-zA-Z0-9_]+)|x\.com\/([a-zA-Z0-9_]+)/gi,
      facebook: /facebook\.com\/([a-zA-Z0-9.]+)/gi
    };
  }

  async extractFromAd(ad) {
    const contactInfo = {
      email: null,
      phone: null,
      website: null,
      linkedinProfile: null,
      linkedinCompany: null,
      instagram: null,
      facebook: ad.pageUrl || null,
      twitter: null,
      companyName: ad.pageName,
      followerCount: 0
    };

    try {
      logger.info(`Starting contact extraction for ad: ${ad.adId || 'unknown'}`);
      
      // 1. Extract from ad copy
      if (ad.adCopy) {
        logger.debug(`Extracting from ad copy (length: ${ad.adCopy.length})`);
        this.extractFromText(ad.adCopy, contactInfo);
        logger.debug(`After ad copy extraction - Email: ${contactInfo.email || 'none'}, Phone: ${contactInfo.phone || 'none'}`);
      } else {
        logger.warn('No ad copy available for extraction');
      }

      // 2. Extract from landing page if available
      let landingPageUrl = ad.landingPageUrl;
      
      // Fallback: Try to extract from ad snapshot URL if landing page not found
      if (!landingPageUrl && ad.adSnapshotUrl) {
        try {
          // Sometimes the snapshot URL contains the landing page info
          const snapshotMatch = ad.adSnapshotUrl.match(/[?&]url=([^&]+)/);
          if (snapshotMatch) {
            landingPageUrl = decodeURIComponent(snapshotMatch[1]);
            logger.info(`Extracted landing page from snapshot URL: ${landingPageUrl}`);
          }
        } catch (error) {
          logger.debug('Could not extract landing page from snapshot URL');
        }
      }
      
      if (landingPageUrl) {
        logger.info(`Attempting to scrape landing page: ${landingPageUrl}`);
        try {
          const landingPageData = await this.scrapeLandingPage(landingPageUrl);
          this.mergeContactInfo(contactInfo, landingPageData);
          logger.info(`Landing page extraction complete - Found: ${JSON.stringify({
            email: !!landingPageData.email,
            phone: !!landingPageData.phone,
            website: !!landingPageData.website
          })}`);
        } catch (error) {
          logger.error(`Failed to scrape landing page ${landingPageUrl}:`, error.message);
        }
      } else {
        logger.warn('No landing page URL available');
      }

      // 3. Extract from Facebook page
      if (ad.pageId) {
        logger.info(`Attempting to scrape Facebook page: ${ad.pageId}`);
        try {
          const facebookPageData = await this.scrapeFacebookPage(ad.pageId);
          this.mergeContactInfo(contactInfo, facebookPageData);
          logger.info(`Facebook page extraction complete - Found: ${JSON.stringify({
            email: !!facebookPageData.email,
            phone: !!facebookPageData.phone,
            website: !!facebookPageData.website,
            followerCount: facebookPageData.followerCount
          })}`);
        } catch (error) {
          logger.error(`Failed to scrape Facebook page ${ad.pageId}:`, error.message);
        }
      } else {
        logger.warn(`No page ID available (pageUrl: ${ad.pageUrl || 'none'})`);
        
        // Try to extract page ID from pageUrl if available
        if (ad.pageUrl && !ad.pageId) {
          const pageIdMatch = ad.pageUrl.match(/view_all_page_id=(\d+)/);
          if (pageIdMatch) {
            const extractedPageId = pageIdMatch[1];
            logger.info(`Extracted page ID from URL: ${extractedPageId}`);
            try {
              const facebookPageData = await this.scrapeFacebookPage(extractedPageId);
              this.mergeContactInfo(contactInfo, facebookPageData);
            } catch (error) {
              logger.error(`Failed to scrape Facebook page with extracted ID:`, error.message);
            }
          }
        }
      }

      // 4. If no email found yet, try to find it from website
      if (!contactInfo.email && contactInfo.website) {
        logger.info(`Attempting to scrape website contact pages: ${contactInfo.website}`);
        try {
          const websiteData = await this.scrapeWebsiteContactPage(contactInfo.website);
          this.mergeContactInfo(contactInfo, websiteData);
          logger.info(`Website contact page extraction complete - Found email: ${!!websiteData.email}`);
        } catch (error) {
          logger.error(`Failed to scrape website contact pages:`, error.message);
        }
      }

      // Final summary
      const foundCount = [
        contactInfo.email,
        contactInfo.phone,
        contactInfo.website,
        contactInfo.linkedinProfile,
        contactInfo.instagram,
        contactInfo.facebook
      ].filter(Boolean).length;
      
      logger.info(`Contact extraction complete - Found ${foundCount} contact fields for ${ad.pageName || 'unknown'}`);

    } catch (error) {
      logger.error('Error in extractFromAd:', error);
      logger.error('Error stack:', error.stack);
    }

    return contactInfo;
  }

  extractFromText(text, contactInfo) {
    if (!text) return;

    // Extract email - try multiple patterns
    const emailMatches = text.match(this.patterns.email);
    if (emailMatches && emailMatches.length > 0) {
      // Filter out common false positives
      const validEmails = emailMatches.filter(email => {
        const lower = email.toLowerCase();
        return !lower.includes('example.com') && 
               !lower.includes('test.com') && 
               !lower.includes('domain.com') &&
               !lower.includes('email.com') &&
               !lower.includes('@facebook') &&
               !lower.includes('@instagram');
      });
      if (validEmails.length > 0) {
        contactInfo.email = this.cleanEmail(validEmails[0]);
      }
    }

    // Extract phone - improved pattern matching
    const phoneMatches = text.match(this.patterns.phone);
    if (phoneMatches && phoneMatches.length > 0) {
      // Filter out common false positives (like years, zip codes)
      const validPhones = phoneMatches.filter(phone => {
        const cleaned = phone.replace(/[^\d]/g, '');
        // Must have at least 10 digits and not be a year (1900-2099)
        return cleaned.length >= 10 && 
               (cleaned.length < 4 || parseInt(cleaned) < 1900 || parseInt(cleaned) > 2099);
      });
      if (validPhones.length > 0) {
        contactInfo.phone = this.cleanPhone(validPhones[0]);
      }
    }

    // Extract social media - improved URL extraction
    const linkedinMatches = text.match(this.patterns.linkedin);
    if (linkedinMatches && linkedinMatches.length > 0) {
      const linkedinUrl = linkedinMatches[0];
      // Ensure it's a full URL
      if (!linkedinUrl.startsWith('http')) {
        contactInfo.linkedinProfile = this.cleanLinkedInUrl(`https://${linkedinUrl}`);
      } else {
        contactInfo.linkedinProfile = this.cleanLinkedInUrl(linkedinUrl);
      }
    }

    const instagramMatches = text.match(this.patterns.instagram);
    if (instagramMatches && instagramMatches.length > 0) {
      const instagramUrl = instagramMatches[0];
      // Ensure it's a full URL
      if (!instagramUrl.startsWith('http')) {
        contactInfo.instagram = this.cleanInstagramUrl(`https://${instagramUrl}`);
      } else {
        contactInfo.instagram = this.cleanInstagramUrl(instagramUrl);
      }
    }
    
    // Extract Twitter/X
    const twitterMatches = text.match(this.patterns.twitter);
    if (twitterMatches && twitterMatches.length > 0) {
      const twitterUrl = twitterMatches[0];
      if (!twitterUrl.startsWith('http')) {
        contactInfo.twitter = `https://${twitterUrl}`;
      } else {
        contactInfo.twitter = twitterUrl;
      }
    }
  }

  async scrapeLandingPage(url) {
    const page = await this.browser.newPage();
    const contactInfo = {
      email: null,
      phone: null,
      website: url,
      linkedinProfile: null,
      linkedinCompany: null,
      instagram: null,
      twitter: null,
      companyName: null
    };

    try {
      logger.info(`Scraping landing page: ${url}`);

      await page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
      
      // Set viewport
      await page.setViewport({ width: 1920, height: 1080 });
      
      await page.goto(url, { 
        waitUntil: 'networkidle2',
        timeout: 30000 
      }).catch(error => {
        logger.warn(`Navigation timeout for ${url}, trying domcontentloaded:`, error.message);
        return page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 });
      });

      await page.waitForTimeout(3000);

      // Extract all text content and links
      const pageData = await page.evaluate(() => {
        return {
          text: document.body.innerText,
          html: document.body.innerHTML,
          title: document.title,
          links: Array.from(document.querySelectorAll('a')).map(a => ({
            href: a.href,
            text: a.textContent.trim()
          }))
        };
      });

      // Extract from page text
      this.extractFromText(pageData.text, contactInfo);

      // Extract company name from title if not found
      if (!contactInfo.companyName && pageData.title) {
        contactInfo.companyName = this.extractCompanyFromTitle(pageData.title);
      }

      // Extract from links
      for (const link of pageData.links) {
        const href = link.href.toLowerCase();
        
        if (href.includes('linkedin.com/in/')) {
          contactInfo.linkedinProfile = link.href;
        } else if (href.includes('linkedin.com/company/')) {
          contactInfo.linkedinCompany = link.href;
        } else if (href.includes('instagram.com')) {
          contactInfo.instagram = link.href;
        } else if (href.includes('twitter.com') || href.includes('x.com')) {
          contactInfo.twitter = link.href;
        } else if (href.includes('facebook.com')) {
          contactInfo.facebook = link.href;
        } else if (href.startsWith('mailto:')) {
          contactInfo.email = link.href.replace('mailto:', '');
        } else if (href.startsWith('tel:')) {
          contactInfo.phone = link.href.replace('tel:', '');
        }
      }

      // Try to find contact page
      const contactPageLink = pageData.links.find(link => 
        link.text.toLowerCase().includes('contact') ||
        link.href.toLowerCase().includes('contact')
      );

      if (contactPageLink && !contactInfo.email) {
        const contactPageData = await this.scrapeContactPage(page, contactPageLink.href);
        this.mergeContactInfo(contactInfo, contactPageData);
      }

      logger.info(`Extracted from landing page: ${JSON.stringify({
        email: contactInfo.email || 'none',
        phone: contactInfo.phone || 'none',
        website: contactInfo.website || 'none',
        linkedinProfile: contactInfo.linkedinProfile || 'none',
        instagram: contactInfo.instagram || 'none',
        twitter: contactInfo.twitter || 'none'
      })}`);

    } catch (error) {
      logger.error(`Error scraping landing page ${url}:`, error.message);
      logger.error(`Error stack:`, error.stack);
    } finally {
      try {
        await page.close();
      } catch (closeError) {
        logger.warn('Error closing page:', closeError.message);
      }
    }

    return contactInfo;
  }

  async scrapeContactPage(page, url) {
    const contactInfo = {
      email: null,
      phone: null
    };

    try {
      await page.goto(url, { 
        waitUntil: 'networkidle2',
        timeout: 20000 
      });

      await page.waitForTimeout(1500);

      const pageText = await page.evaluate(() => document.body.innerText);
      this.extractFromText(pageText, contactInfo);

    } catch (error) {
      logger.error(`Error scraping contact page ${url}:`, error.message);
    }

    return contactInfo;
  }

  async scrapeWebsiteContactPage(websiteUrl) {
    const page = await this.browser.newPage();
    const contactInfo = {
      email: null,
      phone: null
    };

    try {
      // Try common contact page URLs
      const contactUrls = [
        `${websiteUrl}/contact`,
        `${websiteUrl}/contact-us`,
        `${websiteUrl}/about`,
        `${websiteUrl}/about-us`
      ];

      for (const url of contactUrls) {
        try {
          await page.goto(url, { 
            waitUntil: 'networkidle2',
            timeout: 15000 
          });

          const pageText = await page.evaluate(() => document.body.innerText);
          this.extractFromText(pageText, contactInfo);

          // If we found email, no need to check other pages
          if (contactInfo.email) {
            break;
          }

        } catch (error) {
          // Page doesn't exist, try next URL
          continue;
        }
      }

    } catch (error) {
      logger.error(`Error scraping website contact pages:`, error.message);
    } finally {
      await page.close();
    }

    return contactInfo;
  }

  async scrapeFacebookPage(pageId) {
    const page = await this.browser.newPage();
    const contactInfo = {
      email: null,
      phone: null,
      website: null,
      instagram: null,
      followerCount: 0,
      category: null
    };

    try {
      // Try multiple URL patterns for Facebook pages
      const urlPatterns = [
        `https://www.facebook.com/profile.php?id=${pageId}`,
        `https://www.facebook.com/${pageId}`,
        `https://m.facebook.com/profile.php?id=${pageId}`
      ];
      
      let url = urlPatterns[0];
      logger.info(`Scraping Facebook page: ${url}`);

      await page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
      await page.setViewport({ width: 1920, height: 1080 });

      let navigationSuccess = false;
      for (const tryUrl of urlPatterns) {
        try {
          await page.goto(tryUrl, { 
            waitUntil: 'networkidle2',
            timeout: 20000 
          });
          navigationSuccess = true;
          url = tryUrl;
          break;
        } catch (error) {
          logger.debug(`Failed to navigate to ${tryUrl}, trying next pattern...`);
          continue;
        }
      }
      
      if (!navigationSuccess) {
        logger.warn(`Failed to navigate to any Facebook page URL for pageId ${pageId}`);
        return contactInfo;
      }

      await page.waitForTimeout(3000);

      const pageData = await page.evaluate(() => {
        const data = {
          text: document.body.innerText,
          links: Array.from(document.querySelectorAll('a')).map(a => ({
            href: a.href,
            text: a.textContent.trim()
          }))
        };

        // Try to extract follower count
        const followText = document.body.textContent;
        const followMatch = followText.match(/([\d,]+)\s+followers?/i);
        if (followMatch) {
          data.followerCount = parseInt(followMatch[1].replace(/,/g, ''));
        }

        return data;
      });

      // Extract contact info from page
      this.extractFromText(pageData.text, contactInfo);

      // Extract from links
      for (const link of pageData.links) {
        const href = link.href.toLowerCase();
        
        if (href.includes('instagram.com') && !contactInfo.instagram) {
          contactInfo.instagram = link.href;
        } else if (href.startsWith('http') && 
                   !href.includes('facebook.com') && 
                   !href.includes('instagram.com') &&
                   !contactInfo.website) {
          contactInfo.website = link.href;
        }
      }

      contactInfo.followerCount = pageData.followerCount || 0;
      
      logger.debug(`Facebook page extraction results: ${JSON.stringify({
        email: !!contactInfo.email,
        phone: !!contactInfo.phone,
        website: !!contactInfo.website,
        instagram: !!contactInfo.instagram,
        followerCount: contactInfo.followerCount
      })}`);

    } catch (error) {
      logger.error(`Error scraping Facebook page ${pageId}:`, error.message);
      logger.error(`Error stack:`, error.stack);
    } finally {
      try {
        await page.close();
      } catch (closeError) {
        logger.warn('Error closing page:', closeError.message);
      }
    }

    return contactInfo;
  }

  mergeContactInfo(target, source) {
    for (const key in source) {
      if (source[key] && !target[key]) {
        target[key] = source[key];
      }
    }
  }

  // Cleaning and formatting functions
  cleanEmail(email) {
    return email.toLowerCase().trim();
  }

  cleanPhone(phone) {
    return phone.replace(/[^\d+]/g, '');
  }

  cleanLinkedInUrl(url) {
    const match = url.match(/linkedin\.com\/(in|company)\/([a-zA-Z0-9_-]+)/i);
    if (match) {
      return `https://www.linkedin.com/${match[1]}/${match[2]}`;
    }
    return url;
  }

  cleanInstagramUrl(url) {
    const match = url.match(/instagram\.com\/([a-zA-Z0-9._]+)/i);
    if (match) {
      return `https://www.instagram.com/${match[1]}`;
    }
    return url;
  }

  extractCompanyFromTitle(title) {
    // Remove common suffixes from title
    const cleaned = title
      .replace(/\s*[-|–]\s*.*/g, '')
      .replace(/\s*[|]\s*.*/g, '')
      .trim();
    
    return cleaned;
  }
}

module.exports = { ContactExtractor };
