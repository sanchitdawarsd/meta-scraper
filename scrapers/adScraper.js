/**
 * Ad Scraper Module
 * Handles scraping ads from Meta Ad Library web interface
 */

const { logger } = require('../utils/logger');
const fs = require('fs').promises;
const path = require('path');

class AdScraper {
  constructor(browser, config) {
    this.browser = browser;
    this.config = config;
    this.screenshotDir = path.join(process.cwd(), 'logs', 'screenshots');
    this.ensureScreenshotDirectory();
  }

  async ensureScreenshotDirectory() {
    try {
      await fs.mkdir(this.screenshotDir, { recursive: true });
    } catch (error) {
      // Directory might already exist, ignore
    }
  }

  async scrapeAdsByKeyword(keyword, country) {
    const page = await this.browser.newPage();
    
    try {
      await page.setViewport({ width: 1920, height: 1080 });
      
      // Set a realistic user agent
      await page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');

      // Build the Ad Library URL
      const url = this.buildAdLibraryUrl(keyword, country);
      logger.info(`Navigating to: ${url}`);

      await page.goto(url, { 
        waitUntil: 'networkidle2',
        timeout: 60000 
      });

      // Check for login prompts, captchas, or error pages
      const pageCheck = await this.checkPageStatus(page, keyword, country);
      if (!pageCheck.isValid) {
        logger.warn(`Page check failed: ${pageCheck.reason}`);
        if (this.config.enableScreenshots) {
          await this.takeScreenshot(page, `error_${keyword}_${country}`);
        }
        return [];
      }

      // Wait for ads to load with improved conditions
      const waitResult = await this.waitForAdsToLoad(page, keyword, country);
      if (!waitResult.success && this.config.enableScreenshots) {
        await this.takeScreenshot(page, `no_ads_${keyword}_${country}`);
        await this.logDOMStructure(page, keyword, country);
      }

      // Scroll and load more ads
      const ads = await this.scrollAndCollectAds(page, keyword);

      logger.info(`Collected ${ads.length} ads for "${keyword}"`);
      
      if (ads.length === 0 && this.config.enableScreenshots) {
        await this.takeScreenshot(page, `zero_ads_${keyword}_${country}`);
        await this.logDOMStructure(page, keyword, country);
      }
      
      return ads;

    } catch (error) {
      logger.error(`Error in scrapeAdsByKeyword for "${keyword}":`, error);
      if (this.config.screenshotOnError) {
        try {
          await this.takeScreenshot(page, `error_${keyword}_${country}`);
        } catch (screenshotError) {
          // Ignore screenshot errors
        }
      }
      return [];
    } finally {
      await page.close();
    }
  }

  buildAdLibraryUrl(keyword, country) {
    const baseUrl = 'https://www.facebook.com/ads/library/';
    const params = new URLSearchParams({
      active_status: 'active',
      ad_type: 'all',
      country: country,
      q: keyword,
      search_type: 'keyword_unordered',
      media_type: 'all'
    });

    return `${baseUrl}?${params.toString()}`;
  }

  async checkPageStatus(page, keyword, country) {
    try {
      const pageInfo = await page.evaluate(() => {
        return {
          title: document.title,
          url: window.location.href,
          bodyText: document.body.innerText.substring(0, 500)
        };
      });

      logger.debug(`Page title: ${pageInfo.title}`);
      logger.debug(`Page URL: ${pageInfo.url}`);

      // Check for login page
      if (pageInfo.title.includes('Log in') || pageInfo.title.includes('Login') || 
          pageInfo.url.includes('login') || pageInfo.bodyText.includes('Log in to Facebook')) {
        return { isValid: false, reason: 'Login page detected' };
      }

      // Check for captcha
      if (pageInfo.bodyText.includes('captcha') || pageInfo.bodyText.includes('CAPTCHA')) {
        return { isValid: false, reason: 'Captcha detected' };
      }

      // Check for error messages
      if (pageInfo.bodyText.includes('Sorry, something went wrong') ||
          pageInfo.bodyText.includes('This content isn\'t available')) {
        return { isValid: false, reason: 'Error page detected' };
      }

      return { isValid: true };
    } catch (error) {
      logger.warn('Error checking page status:', error);
      return { isValid: true }; // Assume valid if check fails
    }
  }

  async waitForAdsToLoad(page, keyword, country) {
    const waitMultiplier = this.config.waitTimeMultiplier || 1;
    const baseTimeout = 30000 * waitMultiplier;
    const maxRetries = this.config.maxRetries || 3;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        // Wait for various possible ad container selectors
        const selectors = [
          '[data-testid="search_result_list"]',
          '[role="main"]',
          'div[data-pagelet*="AdLibrary"]',
          'div[data-pagelet*="SearchResults"]',
          'div[role="feed"]',
          'div._7jyr',
          'div[class*="x1y1aw1k"]',
          'div[class*="x78zum5"]'
        ];

        let foundSelector = false;
        for (const selector of selectors) {
          try {
            await page.waitForSelector(selector, { timeout: baseTimeout / selectors.length });
            foundSelector = true;
            logger.debug(`Found container with selector: ${selector}`);
            break;
          } catch (e) {
            // Try next selector
          }
        }

        if (!foundSelector) {
          logger.warn(`No container selector found on attempt ${attempt}`);
        }

        // Wait for actual ad elements (images, links, text)
        const adElementSelectors = [
          'img[src*="scontent"]',
          'a[href*="/ads/library/"]',
          'div[role="article"]',
          'div[data-testid*="ad"]'
        ];

        let foundAdElement = false;
        for (const selector of adElementSelectors) {
          try {
            await page.waitForSelector(selector, { timeout: 5000 });
            foundAdElement = true;
            logger.debug(`Found ad element with selector: ${selector}`);
            break;
          } catch (e) {
            // Try next selector
          }
        }

        // Additional wait for content to render
        await page.waitForTimeout(3000 * waitMultiplier);

        // Verify we actually have content
        const hasContent = await page.evaluate(() => {
          const bodyText = document.body.innerText;
          return bodyText.length > 100 && 
                 (bodyText.includes('ad') || bodyText.includes('Ad') || 
                  bodyText.includes('Facebook') || bodyText.includes('Instagram'));
        });

        if (hasContent) {
          logger.info('Ads loaded successfully');
          return { success: true };
        } else if (attempt < maxRetries) {
          logger.warn(`Attempt ${attempt} failed, retrying...`);
          await page.waitForTimeout(2000 * waitMultiplier);
        }

      } catch (error) {
        if (attempt < maxRetries) {
          logger.warn(`Wait attempt ${attempt} failed, retrying...`);
          await page.waitForTimeout(2000 * waitMultiplier);
        } else {
          logger.warn('Timeout waiting for ads to load, continuing anyway...');
          return { success: false };
        }
      }
    }

    return { success: false };
  }

  async scrollAndCollectAds(page, keyword) {
    const ads = [];
    const maxScrolls = 10;
    const waitMultiplier = this.config.waitTimeMultiplier || 1;
    let scrollCount = 0;
    let previousHeight = 0;
    let noNewAdsCount = 0;

    while (scrollCount < maxScrolls && ads.length < this.config.maxResultsPerSearch) {
      // Scroll down gradually to trigger lazy loading
      await page.evaluate(() => {
        window.scrollBy(0, window.innerHeight * 0.8);
      });

      await page.waitForTimeout(2000 * waitMultiplier);

      // Wait for new content to load after scroll
      const beforeHeight = await page.evaluate(() => document.body.scrollHeight);
      await page.waitForTimeout(1000 * waitMultiplier);
      const afterHeight = await page.evaluate(() => document.body.scrollHeight);

      // Extract ads from current view
      const newAds = await this.extractAdsFromPage(page);
      const adsBefore = ads.length;
      
      for (const ad of newAds) {
        // Avoid duplicates by checking multiple fields
        const isDuplicate = ads.some(existingAd => 
          existingAd.adId === ad.adId ||
          (existingAd.pageId && ad.pageId && existingAd.pageId === ad.pageId) ||
          (existingAd.pageUrl && ad.pageUrl && existingAd.pageUrl === ad.pageUrl)
        );
        
        if (!isDuplicate) {
          ads.push(ad);
        }
      }

      // Check if we've reached the bottom or no new content
      const currentHeight = await page.evaluate(() => document.body.scrollHeight);
      
      if (currentHeight === previousHeight) {
        noNewAdsCount++;
        if (noNewAdsCount >= 2) {
          logger.info('Reached end of results');
          break;
        }
      } else {
        noNewAdsCount = 0;
      }

      // If no new ads found after multiple scrolls, might be at end
      if (ads.length === adsBefore && scrollCount > 3) {
        noNewAdsCount++;
        if (noNewAdsCount >= 3) {
          logger.info('No new ads found after multiple scrolls, stopping');
          break;
        }
      }

      previousHeight = currentHeight;
      scrollCount++;

      logger.info(`Scroll ${scrollCount}: Collected ${ads.length} ads so far`);
    }

    return ads.slice(0, this.config.maxResultsPerSearch);
  }

  async takeScreenshot(page, filename) {
    try {
      const screenshotPath = path.join(this.screenshotDir, `${filename}_${Date.now()}.png`);
      await page.screenshot({ 
        path: screenshotPath, 
        fullPage: true 
      });
      logger.debug(`Screenshot saved: ${screenshotPath}`);
    } catch (error) {
      logger.warn('Failed to take screenshot:', error);
    }
  }

  async logDOMStructure(page, keyword, country) {
    try {
      const domInfo = await page.evaluate(() => {
        const info = {
          title: document.title,
          url: window.location.href,
          bodyTextLength: document.body.innerText.length,
          possibleSelectors: {},
          allLinks: [],
          allImages: []
        };

        // Check various selectors
        const selectorsToCheck = [
          '[data-testid="search_result_list"]',
          '[role="article"]',
          '[role="main"]',
          'div[data-pagelet*="AdLibrary"]',
          'div[data-pagelet*="SearchResults"]',
          'div[role="feed"]',
          'div._7jyr',
          'a[href*="/ads/library/"]',
          'img[src*="scontent"]'
        ];

        selectorsToCheck.forEach(selector => {
          try {
            const elements = document.querySelectorAll(selector);
            info.possibleSelectors[selector] = elements.length;
          } catch (e) {
            info.possibleSelectors[selector] = 'error';
          }
        });

        // Get sample links
        const links = Array.from(document.querySelectorAll('a[href]')).slice(0, 20);
        info.allLinks = links.map(link => ({
          href: link.href.substring(0, 100),
          text: link.textContent.trim().substring(0, 50)
        }));

        // Get sample images
        const images = Array.from(document.querySelectorAll('img[src]')).slice(0, 10);
        info.allImages = images.map(img => ({
          src: img.src.substring(0, 100),
          alt: img.alt || ''
        }));

        return info;
      });

      logger.debug(`DOM Structure for ${keyword} in ${country}:`, domInfo);
    } catch (error) {
      logger.warn('Failed to log DOM structure:', error);
    }
  }

  async extractAdsFromPage(page) {
    try {
      const ads = await page.evaluate(() => {
        const adElements = [];
        const debugInfo = {
          containersFound: 0,
          selectorUsed: '',
          extractionResults: [],
          domDebug: []
        };
        
        // Find all ad containers - Look for containers that have BOTH ad copy AND links/images
        // IMPORTANT: Exclude navigation/header elements - they have links but aren't ads
        
        // Helper function to check if container is a navigation/header element
        const isNavigationElement = (el) => {
          const text = el.textContent.toLowerCase();
          const links = Array.from(el.querySelectorAll('a[href]'));
          const hasNavLinks = links.some(link => {
            const href = link.getAttribute('href') || '';
            return href.includes('/ads/library/?source=') || 
                   href.includes('/ads/library/report') ||
                   href.includes('/ads/library/api') ||
                   href.includes('/ads/library/branded_content');
          });
          const hasNavText = text.includes('ad library report') || 
                           text.includes('ad library api') ||
                           text.includes('branded content') ||
                           (text.includes('meta ad library') && !text.includes('view_all_page_id'));
          return hasNavLinks || hasNavText;
        };
        
        // Helper function to check if container is an actual ad
        const isAdContainer = (el) => {
          const rect = el.getBoundingClientRect();
          const hasImage = el.querySelector('img[src*="scontent"]') || el.querySelector('img[src*="fbcdn"]');
          const hasAdLink = el.querySelector('a[href*="view_all_page_id"]') || el.querySelector('a[href*="page_id"]');
          const hasText = el.textContent.trim().length > 50;
          const hasAdText = el.textContent.includes('Started running') || 
                           el.textContent.match(/\d+\s+ads?/i) ||
                           el.querySelector('div._7jyr'); // The ad copy container
          
          // Must have substantial size AND ad-specific content
          return rect.height > 100 && 
                 rect.width > 200 && 
                 hasText && 
                 (hasImage || hasAdLink) &&
                 hasAdText &&
                 !isNavigationElement(el);
        };

        const possibleSelectors = [
          '[role="article"]',  // Facebook uses this for content items
          'div[data-pagelet*="AdLibrary"] > div > div',  // Nested AdLibrary structure
          '[data-testid="search_result_list"] > div > div',
          '[data-testid="search_result_list"] > div',
          'div[data-pagelet*="AdLibrary"] > div',
          'div[data-pagelet*="SearchResults"] > div',
          'div[role="feed"] > div > div',
          'div[role="feed"] > div'
        ];

        let containers = [];
        let usedSelector = '';
        
        for (const selector of possibleSelectors) {
          try {
            const elements = document.querySelectorAll(selector);
            if (elements.length > 0) {
              containers = Array.from(elements).filter(isAdContainer);
              if (containers.length > 0) {
                usedSelector = selector;
                debugInfo.selectorUsed = selector;
                debugInfo.containersFound = containers.length;
                break;
              }
            }
          } catch (e) {
            // Continue to next selector
          }
        }

        // If no containers found, try finding parent containers of div._7jyr (the text containers)
        if (containers.length === 0) {
          const textContainers = document.querySelectorAll('div._7jyr');
          if (textContainers.length > 0) {
            containers = Array.from(textContainers).map(textContainer => {
              // Find the parent that has links/images - go up the DOM tree
              let parent = textContainer.parentElement;
              let levelsUp = 0;
              while (parent && levelsUp < 5) {
                if (isAdContainer(parent) && !isNavigationElement(parent)) {
                  return parent;
                }
                parent = parent.parentElement;
                levelsUp++;
              }
              return null; // Don't use if no good parent found
            }).filter(el => el !== null);
            
            if (containers.length > 0) {
              usedSelector = 'parent-of-div._7jyr';
              debugInfo.selectorUsed = 'parent-of-div._7jyr';
              debugInfo.containersFound = containers.length;
            }
          }
        }

        // Last resort: broad search for any divs with substantial content
        if (containers.length === 0) {
          const allDivs = Array.from(document.querySelectorAll('div'));
          containers = allDivs.filter(el => {
            return isAdContainer(el) && !isNavigationElement(el);
          }).slice(0, 20);
          
          if (containers.length > 0) {
            usedSelector = 'fallback-broad-search';
            debugInfo.selectorUsed = 'fallback-broad-search';
            debugInfo.containersFound = containers.length;
          }
        }

        containers.forEach((container, index) => {
          try {
            const ad = {
              adId: `ad_${Date.now()}_${index}`,
              pageName: '',
              pageUrl: '',
              pageId: '',
              adCopy: '',
              adCreativeUrl: '',
              adSnapshotUrl: '',
              callToAction: '',
              landingPageUrl: '',
              startDate: '',
              platforms: [],
              mediaType: '',
              category: '',
              activeAdsCount: 0,
              country: ''
            };
            
            // Debug: Log DOM structure for first 2 containers
            if (index < 2) {
              const debugDOM = {
                containerHTML: container.innerHTML.substring(0, 2000),
                allLinks: Array.from(container.querySelectorAll('a[href]')).slice(0, 15).map(a => ({
                  href: a.getAttribute('href'),
                  text: a.textContent.trim().substring(0, 150),
                  ariaLabel: a.getAttribute('aria-label') || '',
                  title: a.getAttribute('title') || '',
                  innerHTML: a.innerHTML.substring(0, 300)
                })),
                allSpans: Array.from(container.querySelectorAll('span')).slice(0, 15).map(s => ({
                  text: s.textContent.trim().substring(0, 150),
                  dir: s.getAttribute('dir') || '',
                  className: s.className || '',
                  innerHTML: s.innerHTML.substring(0, 300)
                })),
                allStrongs: Array.from(container.querySelectorAll('strong')).slice(0, 10).map(s => ({
                  text: s.textContent.trim().substring(0, 150),
                  innerHTML: s.innerHTML.substring(0, 300)
                })),
                textContent: container.textContent.substring(0, 1000),
                // Check for specific patterns
                hasViewAllPageId: container.innerHTML.includes('view_all_page_id'),
                hasAdsLibrary: container.innerHTML.includes('/ads/library'),
                hasPageId: container.innerHTML.includes('page_id'),
                // Try to find page link manually
                pageLinkHrefs: Array.from(container.querySelectorAll('a[href]'))
                  .map(a => a.getAttribute('href'))
                  .filter(href => href && (href.includes('view_all_page_id') || href.includes('/ads/library') || href.includes('page_id')))
                  .slice(0, 5)
              };
              debugInfo.domDebug.push(debugDOM);
            }

            // Extract page name - improved selectors with more patterns
            // First, try to find the page link and extract name from it
            const pageLinkSelectors = [
              'a[href*="view_all_page_id"]',
              'a[href*="/ads/library"]',
              'a[href*="page_id"]'
            ];
            
            let pageLink = null;
            for (const selector of pageLinkSelectors) {
              pageLink = container.querySelector(selector);
              if (pageLink) break;
            }
            
            // If we found a page link, extract name from it
            if (pageLink) {
              // Try multiple ways to get the text
              const linkText = pageLink.textContent.trim() || 
                              pageLink.getAttribute('aria-label') ||
                              pageLink.getAttribute('title') ||
                              '';
              
              // Also check child elements
              const childText = pageLink.querySelector('span, strong, div');
              const finalText = (childText ? childText.textContent.trim() : '') || linkText;
              
              if (finalText && finalText.length > 0 && finalText.length < 300 && 
                  !finalText.match(/^(See|View|More|Less|Show|Hide|Click|Learn|Started)/i)) {
                ad.pageName = finalText;
              }
            }
            
            // If still no page name, try broader selectors
            if (!ad.pageName) {
              const pageNameSelectors = [
                'span[dir="ltr"] strong',
                'span[dir="auto"] strong',
                'div[role="link"] span',
                'div[role="link"] strong',
                'a strong',
                'a span[dir="auto"]',
                'h2',
                'h3',
                'strong'
              ];

              for (const selector of pageNameSelectors) {
                const pageNameEl = container.querySelector(selector);
                if (pageNameEl) {
                  const text = pageNameEl.textContent.trim();
                  if (text.length > 0 && text.length < 300 && 
                      !text.match(/^(See|View|More|Less|Show|Hide|Click|Learn|Started|Facebook|Instagram)/i) &&
                      !text.match(/^\d+\s+ads?/i)) {
                    ad.pageName = text;
                    break;
                  }
                }
              }
            }
            
            // Last resort: get first meaningful text from container
            if (!ad.pageName) {
              const allText = container.textContent.trim();
              const lines = allText.split('\n').map(l => l.trim()).filter(l => l.length > 0);
              for (const line of lines) {
                if (line.length > 3 && line.length < 100 &&
                    !line.match(/^(See|View|More|Less|Show|Hide|Click|Learn|Started|Facebook|Instagram)/i) &&
                    !line.match(/^\d+\s+ads?/i) &&
                    !line.match(/^Started running/i)) {
                  ad.pageName = line;
                  break;
                }
              }
            }

            // Extract page URL and ID - use the pageLink we found above
            if (pageLink) {
              let href = pageLink.getAttribute('href');
              if (href) {
                // Handle relative URLs
                if (!href.startsWith('http')) {
                  if (href.startsWith('/')) {
                    href = 'https://www.facebook.com' + href;
                  } else {
                    href = 'https://www.facebook.com/' + href;
                  }
                }
                ad.pageUrl = href;
                
                // Extract page ID from URL - multiple patterns
                const pageIdPatterns = [
                  /view_all_page_id=(\d+)/,
                  /page_id=(\d+)/,
                  /[?&]id=(\d+)/,
                  /\/ads\/library\/\?.*view_all_page_id=(\d+)/,
                  /profile\.php\?id=(\d+)/,
                  /\/(\d+)(?:\/|\?|$)/
                ];

                for (const pattern of pageIdPatterns) {
                  const match = href.match(pattern);
                  if (match && match[1]) {
                    ad.pageId = match[1];
                    break;
                  }
                }
              }
            }
            
            // Fallback: search ALL links in container more aggressively
            if (!ad.pageUrl) {
              const allLinks = Array.from(container.querySelectorAll('a[href]'));
              
              // First pass: look for specific patterns
              for (const link of allLinks) {
                const href = link.getAttribute('href');
                if (!href) continue;
                
                // Check for page-related URLs
                if (href.includes('/ads/library') || 
                    href.includes('view_all_page_id') || 
                    href.includes('page_id') ||
                    href.includes('profile.php')) {
                  let fullHref = href;
                  if (!fullHref.startsWith('http')) {
                    if (fullHref.startsWith('/')) {
                      fullHref = 'https://www.facebook.com' + fullHref;
                    } else {
                      fullHref = 'https://www.facebook.com/' + fullHref;
                    }
                  }
                  ad.pageUrl = fullHref;
                  
                  // Extract page ID
                  const pageIdPatterns = [
                    /view_all_page_id=(\d+)/,
                    /page_id=(\d+)/,
                    /[?&]id=(\d+)/,
                    /profile\.php\?id=(\d+)/
                  ];
                  
                  for (const pattern of pageIdPatterns) {
                    const match = fullHref.match(pattern);
                    if (match && match[1]) {
                      ad.pageId = match[1];
                      // Also try to get page name from this link if we don't have it
                      if (!ad.pageName) {
                        const linkText = link.textContent.trim() || 
                                        link.getAttribute('aria-label') ||
                                        link.getAttribute('title') ||
                                        '';
                        if (linkText && linkText.length > 0 && linkText.length < 300) {
                          ad.pageName = linkText;
                        }
                      }
                      break;
                    }
                  }
                  if (ad.pageUrl) break;
                }
              }
              
              // Second pass: look for any Facebook page link (more aggressive)
              if (!ad.pageUrl) {
                for (const link of allLinks) {
                  const href = link.getAttribute('href');
                  if (!href) continue;
                  
                  // Look for any link that might be a Facebook page
                  if (href.includes('facebook.com') && 
                      (href.includes('/') || href.match(/\d+/))) {
                    let fullHref = href;
                    if (!fullHref.startsWith('http')) {
                      if (fullHref.startsWith('/')) {
                        fullHref = 'https://www.facebook.com' + fullHref;
                      } else {
                        fullHref = 'https://www.facebook.com/' + fullHref;
                      }
                    }
                    
                    // Try to extract page ID from any numeric pattern
                    const pageIdMatch = fullHref.match(/[?&]id=(\d+)/) || 
                                       fullHref.match(/profile\.php\?id=(\d+)/) ||
                                       fullHref.match(/\/(\d{10,})(?:\/|\?|$)/);
                    
                    if (pageIdMatch && pageIdMatch[1]) {
                      ad.pageUrl = fullHref;
                      ad.pageId = pageIdMatch[1];
                      // Try to get page name
                      if (!ad.pageName) {
                        const linkText = link.textContent.trim() || 
                                        link.getAttribute('aria-label') ||
                                        '';
                        if (linkText && linkText.length > 0 && linkText.length < 300) {
                          ad.pageName = linkText;
                        }
                      }
                      break;
                    }
                  }
                }
              }
            }

            // Extract ad copy - improved extraction with broader patterns
            const copySelectors = [
              'span[dir="ltr"]',  // Facebook uses dir="ltr" for content
              'span[dir="auto"]',
              'div[dir="auto"]',
              'div[dir="ltr"]',
              'p',
              'div[class*="text"]',
              'div[class*="Text"]',
              'span[class*="text"]'
            ];

            const copyTexts = [];
            copySelectors.forEach(selector => {
              const elements = container.querySelectorAll(selector);
              elements.forEach(el => {
                const text = el.textContent.trim();
                // More lenient filtering - accept longer text blocks
                if (text.length > 15 && 
                    text.length < 3000 &&
                    !text.match(/^(See|View|More|Less|Show|Hide|Click|Learn|Started running)/i) &&
                    !text.match(/^Facebook|^Instagram/i) &&
                    !text.includes('Started running on') &&
                    !text.match(/^\d+\s+ads?/i)) {
                  copyTexts.push(text);
                }
              });
            });
            
            // Also try getting all text and finding the longest meaningful block
            if (copyTexts.length === 0) {
              const allTextNodes = [];
              const walker = document.createTreeWalker(
                container,
                NodeFilter.SHOW_TEXT,
                null,
                false
              );
              
              let node = walker.nextNode();
              while (node) {
                const text = node.textContent.trim();
                if (text.length > 30 && text.length < 2000) {
                  allTextNodes.push(text);
                }
                node = walker.nextNode();
              }
              
              // Find the longest text that's likely ad copy
              if (allTextNodes.length > 0) {
                const sorted = allTextNodes.sort((a, b) => b.length - a.length);
                for (const text of sorted) {
                  if (!text.match(/^(See|View|More|Facebook|Instagram|Started)/i)) {
                    copyTexts.push(text);
                    break;
                  }
                }
              }
            }
            
            if (copyTexts.length > 0) {
              // Use the longest text as it's likely the ad copy
              ad.adCopy = copyTexts.sort((a, b) => b.length - a.length)[0];
            }

            // Extract image/video - improved selectors
            const imgSelectors = [
              'img[src*="scontent"]',
              'img[src*="fbcdn"]',
              'img[src*="cdn"]',
              'img[src]'
            ];

            for (const selector of imgSelectors) {
              const img = container.querySelector(selector);
              if (img) {
                const src = img.getAttribute('src');
                if (src && !src.includes('profile') && !src.includes('icon')) {
                  ad.adCreativeUrl = src;
                  ad.mediaType = 'IMAGE';
                  break;
                }
              }
            }

            // Check for video
            const video = container.querySelector('video');
            if (video) {
              const videoSrc = video.getAttribute('src') || 
                            (video.querySelector('source') ? video.querySelector('source').getAttribute('src') : '');
              if (videoSrc) {
                ad.adCreativeUrl = videoSrc;
                ad.mediaType = 'VIDEO';
              }
            }

            // Extract start date - improved patterns
            const datePatterns = [
              /Started running on (.+?)(?:\s|$)/i,
              /Started (.+?)(?:\s|$)/i,
              /Since (.+?)(?:\s|$)/i
            ];

            const allText = container.textContent;
            for (const pattern of datePatterns) {
              const match = allText.match(pattern);
              if (match) {
                ad.startDate = match[1].trim();
                break;
              }
            }

            // Extract "See ad details" link for snapshot URL - multiple patterns
            const snapshotSelectors = [
              'a[href*="snapshot_url"]',
              'a[href*="snapshot"]',
              'a[href*="ad_snapshot"]'
            ];

            for (const selector of snapshotSelectors) {
              const seeDetailsLink = container.querySelector(selector);
              if (seeDetailsLink) {
                let href = seeDetailsLink.getAttribute('href');
                if (href && !href.startsWith('http')) {
                  href = 'https://www.facebook.com' + href;
                }
                ad.adSnapshotUrl = href;
                break;
              }
            }

            // Extract platforms
            const platformText = container.textContent;
            if (platformText.includes('Facebook') || platformText.includes('facebook')) {
              ad.platforms.push('Facebook');
            }
            if (platformText.includes('Instagram') || platformText.includes('instagram')) {
              ad.platforms.push('Instagram');
            }

            // Extract landing page URL (if visible)
            // Try multiple approaches
            const externalLinkSelectors = [
              'a[href^="http"]',
              'a[href^="https"]',
              'a[href*="://"]'
            ];
            
            for (const selector of externalLinkSelectors) {
              const externalLinks = container.querySelectorAll(selector);
              for (const link of externalLinks) {
                const href = link.getAttribute('href');
                if (href && 
                    !href.includes('facebook.com') && 
                    !href.includes('instagram.com') &&
                    !href.includes('fb.com') &&
                    !href.includes('meta.com') &&
                    (href.startsWith('http://') || href.startsWith('https://'))) {
                  ad.landingPageUrl = href;
                  break;
                }
              }
              if (ad.landingPageUrl) break;
            }
            
            // Also check for landing page in ad copy text (sometimes URLs are in text)
            if (!ad.landingPageUrl && ad.adCopy) {
              const urlPattern = /(https?:\/\/[^\s]+)/g;
              const urls = ad.adCopy.match(urlPattern);
              if (urls && urls.length > 0) {
                for (const url of urls) {
                  if (!url.includes('facebook.com') && !url.includes('instagram.com')) {
                    ad.landingPageUrl = url;
                    break;
                  }
                }
              }
            }

            // Generate better ad ID if we have page ID
            if (ad.pageId) {
              ad.adId = `fb_ad_${ad.pageId}_${index}`;
            }

            // Debug: Log extraction results for first 3 containers
            if (index < 3) {
              const debugExtraction = {
                index: index,
                hasPageName: !!ad.pageName,
                hasPageId: !!ad.pageId,
                hasPageUrl: !!ad.pageUrl,
                hasAdCopy: !!ad.adCopy,
                hasAdCreativeUrl: !!ad.adCreativeUrl,
                hasLandingPageUrl: !!ad.landingPageUrl,
                pageName: ad.pageName || 'NOT FOUND',
                pageId: ad.pageId || 'NOT FOUND',
                pageUrl: ad.pageUrl ? ad.pageUrl.substring(0, 80) : 'NOT FOUND',
                landingPageUrl: ad.landingPageUrl ? ad.landingPageUrl.substring(0, 80) : 'NOT FOUND',
                adCopyLength: ad.adCopy ? ad.adCopy.length : 0,
                adCopyPreview: ad.adCopy ? ad.adCopy.substring(0, 100) : 'NOT FOUND',
                adCreativeUrl: ad.adCreativeUrl ? 'FOUND' : 'NOT FOUND'
              };
              debugInfo.extractionResults.push(debugExtraction);
              
              // Also log to console for visibility
              console.log(`\n=== EXTRACTION RESULT ${index} ===`);
              console.log(JSON.stringify(debugExtraction, null, 2));
              console.log(`=== END EXTRACTION RESULT ${index} ===\n`);
            }

            // TEMPORARY: Relaxed validation for debugging - accept ads with ANY meaningful data
            // Original strict validation:
            // if ((ad.pageName || ad.pageId || ad.pageUrl) && 
            //     (ad.adCopy || ad.adCreativeUrl || ad.pageName)) {
            
            // Relaxed validation - accept if we have at least one piece of data
            const hasPageInfo = !!(ad.pageName || ad.pageId || ad.pageUrl);
            const hasContent = !!(ad.adCopy || ad.adCreativeUrl);
            
            if (hasPageInfo || hasContent) {
              // Log what we're adding
              if (index < 3) {
                console.log('ADDING AD:', {
                  index: index,
                  pageName: ad.pageName || 'MISSING',
                  pageId: ad.pageId || 'MISSING',
                  pageUrl: ad.pageUrl ? 'FOUND' : 'MISSING',
                  hasAdCopy: !!ad.adCopy,
                  hasAdCreativeUrl: !!ad.adCreativeUrl
                });
              }
              adElements.push(ad);
            } else {
              // Log why we're rejecting
              if (index < 3) {
                console.log('REJECTED AD - No data found:', {
                  index: index,
                  pageName: ad.pageName || 'MISSING',
                  pageId: ad.pageId || 'MISSING',
                  pageUrl: ad.pageUrl || 'MISSING',
                  adCopy: ad.adCopy ? 'FOUND' : 'MISSING',
                  adCreativeUrl: ad.adCreativeUrl || 'MISSING'
                });
              }
            }

          } catch (err) {
            console.error('Error extracting ad:', err);
            if (index < 3) {
              debugInfo.extractionResults.push({
                index: index,
                error: err.message
              });
            }
          }
        });

        // Log debug info if we found containers but no ads
        if (containers.length > 0 && adElements.length === 0) {
          console.log('DEBUG - Found containers but extracted 0 ads:', debugInfo);
          
          // Log DOM structure of first container for analysis
          if (containers.length > 0) {
            const firstContainer = containers[0];
            const containerAnalysis = {
              innerHTMLLength: firstContainer.innerHTML.length,
              textContentLength: firstContainer.textContent.length,
              allLinks: Array.from(firstContainer.querySelectorAll('a')).map(a => ({
                href: a.getAttribute('href'),
                text: a.textContent.trim().substring(0, 50)
              })).slice(0, 10),
              allImages: Array.from(firstContainer.querySelectorAll('img')).map(img => ({
                src: img.getAttribute('src') ? img.getAttribute('src').substring(0, 80) : null,
                alt: img.getAttribute('alt') || ''
              })).slice(0, 5),
              allSpans: Array.from(firstContainer.querySelectorAll('span')).length,
              allDivs: Array.from(firstContainer.querySelectorAll('div')).length,
              sampleHTML: firstContainer.innerHTML.substring(0, 500)
            };
            console.log('DEBUG - First container analysis:', containerAnalysis);
          }
        }

        return { ads: adElements, debug: debugInfo };
      });

      // Extract ads and debug info
      const result = ads.ads || ads; // Handle both old and new return format
      const debug = ads.debug;
      
      // Log debug information
      if (debug) {
        logger.debug(`Extraction debug - Containers found: ${debug.containersFound}, Selector used: ${debug.selectorUsed}`);
        if (debug.extractionResults && debug.extractionResults.length > 0) {
          logger.debug('Extraction results for first containers:', debug.extractionResults);
          // Also log to console for visibility
          console.log('\n=== EXTRACTION DEBUG RESULTS ===');
          debug.extractionResults.forEach((result, idx) => {
            console.log(`\nContainer ${idx}:`);
            console.log(JSON.stringify(result, null, 2));
          });
          console.log('=== END EXTRACTION DEBUG ===\n');
        }
        
        // Log DOM debug if available
        if (debug.domDebug && debug.domDebug.length > 0) {
          console.log('\n=== DOM DEBUG STRUCTURE ===');
          debug.domDebug.forEach((dom, idx) => {
            console.log(`\nContainer ${idx} DOM:`);
            console.log(`Has view_all_page_id: ${dom.hasViewAllPageId}`);
            console.log(`Has /ads/library: ${dom.hasAdsLibrary}`);
            console.log(`Has page_id: ${dom.hasPageId}`);
            console.log(`Page Link Hrefs found: ${dom.pageLinkHrefs ? dom.pageLinkHrefs.length : 0}`);
            if (dom.pageLinkHrefs && dom.pageLinkHrefs.length > 0) {
              console.log('Page link hrefs:', dom.pageLinkHrefs);
            }
            console.log(`\nFirst 5 Links:`);
            dom.allLinks.slice(0, 5).forEach((link, i) => {
              console.log(`  Link ${i}: href="${link.href?.substring(0, 100)}" text="${link.text?.substring(0, 50)}"`);
            });
            console.log(`\nFirst 5 Spans:`);
            dom.allSpans.slice(0, 5).forEach((span, i) => {
              console.log(`  Span ${i}: text="${span.text?.substring(0, 50)}" dir="${span.dir}"`);
            });
            console.log(`\nFull DOM (first 2000 chars):`);
            console.log(dom.containerHTML);
          });
          console.log('=== END DOM DEBUG ===\n');
        } else {
          logger.warn('DOM debug info not available - this may indicate an issue with extraction');
        }
      }
      
      // If we found containers but no ads, log detailed info
      if (debug && debug.containersFound > 0 && result.length === 0) {
        logger.warn(`Found ${debug.containersFound} containers but extracted 0 ads. Check debug logs above.`);
      }

      return result;

    } catch (error) {
      logger.error('Error in extractAdsFromPage:', error);
      return [];
    }
  }

  async scrapePageDetails(pageId) {
    const page = await this.browser.newPage();
    
    try {
      const url = `https://www.facebook.com/ads/library/?active_status=all&ad_type=all&country=ALL&view_all_page_id=${pageId}`;
      
      await page.goto(url, { 
        waitUntil: 'networkidle2',
        timeout: 30000 
      });

      await page.waitForTimeout(2000);

      const pageDetails = await page.evaluate(() => {
        const details = {
          activeAdsCount: 0,
          category: '',
          followerCount: 0
        };

        // Extract active ads count
        const adCountText = document.body.textContent;
        const countMatch = adCountText.match(/(\d+)\s+ads?\s+in/i);
        if (countMatch) {
          details.activeAdsCount = parseInt(countMatch[1]);
        }

        // Extract category
        const categoryEl = document.querySelector('[data-testid="page_category"]');
        if (categoryEl) {
          details.category = categoryEl.textContent.trim();
        }

        return details;
      });

      return pageDetails;

    } catch (error) {
      logger.error(`Error scraping page details for ${pageId}:`, error);
      return { activeAdsCount: 0, category: '', followerCount: 0 };
    } finally {
      await page.close();
    }
  }
}

module.exports = { AdScraper };
