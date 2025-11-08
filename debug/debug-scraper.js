/**
 * Debug Scraper for Facebook Ad Library
 * Scrapes the page and extracts all links, content, and saves HTML
 * Supports multiple countries and keywords with extensive scrolling
 */

const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
const fs = require('fs').promises;
const path = require('path');

puppeteer.use(StealthPlugin());

// Meta Ads supported countries
const COUNTRIES =['LU', 'IE', 'CH', 'NO', 'SG', 'US', 'QA', 'IS', 'DK', 'AU'];

// Keywords list
const KEYWORDS = [
  'real estate',
  'business coach',
  'life coach',
  'fitness coach',
  'online course',
  'ecommerce store',
  'consulting',
  'cosmetic surgery',
  'luxury Car',
  'fintech'
];

async function scrapePage(keyword, country) {
  const browser = await puppeteer.launch({
    headless: false, // Set to true if you want headless mode
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--window-size=1920,1080'
    ]
  });

  const page = await browser.newPage();
  
  try {
    // Set viewport and user agent
    await page.setViewport({ width: 1920, height: 1080 });
    await page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');

    // Build URL with date filter (ads running for more than 1 month)
    const oneMonthAgo = new Date();
    oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
    const maxDate = oneMonthAgo.toISOString().split('T')[0];
    
    const url = `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=${country}&q=${encodeURIComponent(keyword)}&search_type=keyword_unordered&media_type=all&start_date[max]=${maxDate}`;
    console.log(`\n=== Scraping: "${keyword}" in ${country} ===`);
    console.log(`Navigating to: ${url}`);
    
    await page.goto(url, {
      waitUntil: 'networkidle2',
      timeout: 60000
    });

    // Wait for initial content to load
    await page.waitForTimeout(5000);

    // Scroll down 500 times to load maximum content
    console.log('Scrolling 500 times to load all content...');
    let lastHeight = 0;
    let scrollCount = 0;
    let noChangeCount = 0;
    
    while (scrollCount < 500) {
      // Scroll down
      await page.evaluate(() => {
        window.scrollBy(0, window.innerHeight * 0.8);
      });
      
      await page.waitForTimeout(2000);
      
      // Check if we've reached the bottom
      const currentHeight = await page.evaluate(() => document.body.scrollHeight);
      
      if (currentHeight === lastHeight) {
        noChangeCount++;
        if (noChangeCount >= 3) {
          console.log(`  Reached bottom after ${scrollCount} scrolls`);
          break;
        }
      } else {
        noChangeCount = 0;
      }
      
      lastHeight = currentHeight;
      scrollCount++;
      
      // Progress update every 50 scrolls
      if (scrollCount % 50 === 0) {
        console.log(`  Scrolled ${scrollCount}/500 times...`);
      }
    }
    
    console.log(`  Completed ${scrollCount} scrolls`);

    // Get page metadata
    const pageMetadata = await page.evaluate(() => {
      return {
        title: document.title,
        url: window.location.href,
        bodyTextLength: document.body.innerText.length,
        bodyHTMLLength: document.body.innerHTML.length
      };
    });

    // Extract all data from the page
    console.log('Extracting page data...');
    const pageData = await page.evaluate(() => {
      const data = {
        links: [],
        images: [],
        divs: [],
        spans: [],
        allText: '',
        metadata: {}
      };

      // Extract all links
      const links = document.querySelectorAll('a[href]');
      links.forEach(link => {
        data.links.push({
          href: link.getAttribute('href'),
          text: link.textContent.trim(),
          ariaLabel: link.getAttribute('aria-label') || null,
          title: link.getAttribute('title') || null,
          className: link.className || null,
          innerHTML: link.innerHTML.substring(0, 500) // First 500 chars
        });
      });

      // Extract all images
      const images = document.querySelectorAll('img[src]');
      images.forEach(img => {
        data.images.push({
          src: img.getAttribute('src'),
          alt: img.getAttribute('alt') || null,
          className: img.className || null,
          width: img.width || null,
          height: img.height || null
        });
      });

      // Extract all divs (sample first 200 to avoid huge output)
      const divs = document.querySelectorAll('div');
      const divsArray = Array.from(divs).slice(0, 200);
      divsArray.forEach(div => {
        const rect = div.getBoundingClientRect();
        data.divs.push({
          className: div.className || null,
          id: div.id || null,
          textContent: div.textContent.trim().substring(0, 200), // First 200 chars
          innerHTML: div.innerHTML.substring(0, 500), // First 500 chars
          hasChildren: div.children.length > 0,
          childrenCount: div.children.length,
          dimensions: {
            width: rect.width,
            height: rect.height
          }
        });
      });

      // Extract all spans (sample first 200)
      const spans = document.querySelectorAll('span');
      const spansArray = Array.from(spans).slice(0, 200);
      spansArray.forEach(span => {
        data.spans.push({
          className: span.className || null,
          text: span.textContent.trim().substring(0, 200),
          dir: span.getAttribute('dir') || null,
          innerHTML: span.innerHTML.substring(0, 500)
        });
      });

      // Get all text content
      data.allText = document.body.innerText;

      return data;
    });

    // Get full HTML
    console.log('Getting full HTML...');
    const html = await page.content();

    // Prepare output data
    const outputData = {
      scrapeTimestamp: new Date().toISOString(),
      pageMetadata: pageMetadata,
      statistics: {
        totalLinks: pageData.links.length,
        totalImages: pageData.images.length,
        totalDivs: pageData.divs.length,
        totalSpans: pageData.spans.length,
        textLength: pageData.allText.length
      },
      links: pageData.links,
      images: pageData.images,
      divs: pageData.divs,
      spans: pageData.spans,
      allText: pageData.allText.substring(0, 10000) // First 10k chars of text
    };

    // Ensure debug directory exists
    const debugDir = path.join(process.cwd(), 'debug');
    await fs.mkdir(debugDir, { recursive: true });

    // Save HTML file with keyword and country in filename
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const safeKeyword = keyword.replace(/[^a-z0-9]/gi, '_').toLowerCase();
    const htmlPath = path.join(debugDir, `page-html-${country}-${safeKeyword}-${timestamp}.html`);
    await fs.writeFile(htmlPath, html, 'utf8');
    console.log(`✅ HTML saved to: ${htmlPath}`);

    // Save JSON file with keyword and country in filename
    const jsonPath = path.join(debugDir, `page-data-${country}-${safeKeyword}-${timestamp}.json`);
    await fs.writeFile(jsonPath, JSON.stringify(outputData, null, 2), 'utf8');
    console.log(`✅ JSON saved to: ${jsonPath}`);

    // Print summary
    console.log('\n=== Scrape Summary ===');
    console.log(`Page Title: ${pageMetadata.title}`);
    console.log(`Page URL: ${pageMetadata.url}`);
    console.log(`Total Links: ${outputData.statistics.totalLinks}`);
    console.log(`Total Images: ${outputData.statistics.totalImages}`);
    console.log(`Total Divs: ${outputData.statistics.totalDivs}`);
    console.log(`Total Spans: ${outputData.statistics.totalSpans}`);
    console.log(`Text Length: ${outputData.statistics.textLength} characters`);

    // Show sample links
    console.log('\n=== Sample Links (first 10) ===');
    pageData.links.slice(0, 10).forEach((link, i) => {
      console.log(`${i + 1}. ${link.href}`);
      console.log(`   Text: ${link.text.substring(0, 50)}`);
    });

    // Show links with view_all_page_id
    const pageIdLinks = pageData.links.filter(link => 
      link.href && link.href.includes('view_all_page_id')
    );
    console.log(`\n=== Links with view_all_page_id: ${pageIdLinks.length} ===`);
    pageIdLinks.slice(0, 5).forEach((link, i) => {
      console.log(`${i + 1}. ${link.href}`);
      console.log(`   Text: ${link.text.substring(0, 50)}`);
    });

    return {
      keyword,
      country,
      statistics: outputData.statistics,
      linksCount: pageData.links.length
    };

  } catch (error) {
    console.error(`Error during scraping "${keyword}" in ${country}:`, error);
    return {
      keyword,
      country,
      error: error.message,
      statistics: null,
      linksCount: 0
    };
  } finally {
    await browser.close();
    console.log(`✅ Browser closed for ${country}/${keyword}\n`);
  }
}

// Process all keywords for a single country (using a page/tab)
async function scrapeCountry(browser, country) {
  console.log(`\n=== Starting scraping for country: ${country} ===`);
  console.log(`Processing ${KEYWORDS.length} keywords sequentially...\n`);

  const results = [];

  // Process all keywords for this country sequentially
  for (const keyword of KEYWORDS) {
    const page = await browser.newPage();
    
    try {
      // Set viewport and user agent
      await page.setViewport({ width: 1920, height: 1080 });
      await page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');

      // Build URL with date filter (ads running for more than 1 month)
      const oneMonthAgo = new Date();
      oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
      const maxDate = oneMonthAgo.toISOString().split('T')[0];
      
      const url = `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=${country}&q=${encodeURIComponent(keyword)}&search_type=keyword_unordered&media_type=all&start_date[max]=${maxDate}`;
      console.log(`[${country}] Scraping: "${keyword}"`);
      console.log(`[${country}] URL: ${url}`);
      
      await page.goto(url, {
        waitUntil: 'networkidle2',
        timeout: 60000
      });

      // Wait for initial content to load
      await page.waitForTimeout(5000);

      // Scroll down 500 times to load maximum content
      console.log(`[${country}/${keyword}] Scrolling 500 times...`);
      let lastHeight = 0;
      let scrollCount = 0;
      let noChangeCount = 0;
      
      while (scrollCount < 500) {
        await page.evaluate(() => {
          window.scrollBy(0, window.innerHeight * 0.8);
        });
        
        await page.waitForTimeout(2000);
        
        const currentHeight = await page.evaluate(() => document.body.scrollHeight);
        
        if (currentHeight === lastHeight) {
          noChangeCount++;
          if (noChangeCount >= 3) {
            console.log(`[${country}/${keyword}] Reached bottom after ${scrollCount} scrolls`);
            break;
          }
        } else {
          noChangeCount = 0;
        }
        
        lastHeight = currentHeight;
        scrollCount++;
        
        if (scrollCount % 50 === 0) {
          console.log(`[${country}/${keyword}] Scrolled ${scrollCount}/500...`);
        }
      }
      
      console.log(`[${country}/${keyword}] Completed ${scrollCount} scrolls`);

      // Get page metadata
      const pageMetadata = await page.evaluate(() => {
        return {
          title: document.title,
          url: window.location.href,
          bodyTextLength: document.body.innerText.length,
          bodyHTMLLength: document.body.innerHTML.length
        };
      });

      // Extract all data from the page
      console.log(`[${country}/${keyword}] Extracting page data...`);
      const pageData = await page.evaluate(() => {
        const data = {
          links: [],
          images: [],
          divs: [],
          spans: [],
          allText: '',
          metadata: {}
        };

        // Extract all links
        const links = document.querySelectorAll('a[href]');
        links.forEach(link => {
          data.links.push({
            href: link.getAttribute('href'),
            text: link.textContent.trim(),
            ariaLabel: link.getAttribute('aria-label') || null,
            title: link.getAttribute('title') || null,
            className: link.className || null,
            innerHTML: link.innerHTML.substring(0, 500)
          });
        });

        // Extract all images
        const images = document.querySelectorAll('img[src]');
        images.forEach(img => {
          data.images.push({
            src: img.getAttribute('src'),
            alt: img.getAttribute('alt') || null,
            className: img.className || null,
            width: img.width || null,
            height: img.height || null
          });
        });

        // Extract all divs (sample first 200)
        const divs = document.querySelectorAll('div');
        const divsArray = Array.from(divs).slice(0, 200);
        divsArray.forEach(div => {
          const rect = div.getBoundingClientRect();
          data.divs.push({
            className: div.className || null,
            id: div.id || null,
            textContent: div.textContent.trim().substring(0, 200),
            innerHTML: div.innerHTML.substring(0, 500),
            hasChildren: div.children.length > 0,
            childrenCount: div.children.length,
            dimensions: {
              width: rect.width,
              height: rect.height
            }
          });
        });

        // Extract all spans (sample first 200)
        const spans = document.querySelectorAll('span');
        const spansArray = Array.from(spans).slice(0, 200);
        spansArray.forEach(span => {
          data.spans.push({
            className: span.className || null,
            text: span.textContent.trim().substring(0, 200),
            dir: span.getAttribute('dir') || null,
            innerHTML: span.innerHTML.substring(0, 500)
          });
        });

        data.allText = document.body.innerText;

        return data;
      });

      // Get full HTML
      const html = await page.content();

      // Prepare output data
      const outputData = {
        scrapeTimestamp: new Date().toISOString(),
        keyword,
        country,
        pageMetadata: pageMetadata,
        statistics: {
          totalLinks: pageData.links.length,
          totalImages: pageData.images.length,
          totalDivs: pageData.divs.length,
          totalSpans: pageData.spans.length,
          textLength: pageData.allText.length
        },
        links: pageData.links,
        images: pageData.images,
        divs: pageData.divs,
        spans: pageData.spans,
        allText: pageData.allText.substring(0, 10000)
      };

      // Save files
      const debugDir = path.join(process.cwd(), 'debug');
      await fs.mkdir(debugDir, { recursive: true });

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const safeKeyword = keyword.replace(/[^a-z0-9]/gi, '_').toLowerCase();
      
      const htmlPath = path.join(debugDir, `page-html-${country}-${safeKeyword}-${timestamp}.html`);
      await fs.writeFile(htmlPath, html, 'utf8');
      console.log(`[${country}/${keyword}] ✅ HTML saved: ${htmlPath}`);

      const jsonPath = path.join(debugDir, `page-data-${country}-${safeKeyword}-${timestamp}.json`);
      await fs.writeFile(jsonPath, JSON.stringify(outputData, null, 2), 'utf8');
      console.log(`[${country}/${keyword}] ✅ JSON saved: ${jsonPath}`);

      console.log(`[${country}/${keyword}] ✅ Completed - Found ${pageData.links.length} links`);

      return {
        keyword,
        country,
        statistics: outputData.statistics,
        linksCount: pageData.links.length
      };

    } catch (error) {
      console.error(`[${country}/${keyword}] ❌ Error:`, error.message);
      return {
        keyword,
        country,
        error: error.message,
        statistics: null,
        linksCount: 0
      };
    } finally {
      await page.close();
    }
    
    // Small delay between keywords
    await new Promise(resolve => setTimeout(resolve, 2000));
  }

  console.log(`\n✅ Completed all keywords for country: ${country}`);

  return results;
}

// Main function to process all countries (one browser with multiple tabs)
async function scrapeAll() {
  console.log('=== Starting Multi-Country/Keyword Scraping ===');
  console.log(`Countries: ${COUNTRIES.length}`);
  console.log(`Keywords: ${KEYWORDS.length}`);
  console.log(`Total combinations: ${COUNTRIES.length * KEYWORDS.length}`);
  console.log(`Strategy: One browser with ${COUNTRIES.length} tabs (one per country), all countries run in parallel\n`);

  // Launch single browser
  const browser = await puppeteer.launch({
    headless: false,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--window-size=1920,1080'
    ]
  });

  try {
    // Process all countries in parallel (each country uses a tab in the same browser)
    const countryPromises = COUNTRIES.map(async (country, index) => {
      console.log(`\n[Country ${index + 1}/${COUNTRIES.length}] Starting tab for: ${country}`);
      
      try {
        const countryResults = await scrapeCountry(browser, country);
        return countryResults;
      } catch (error) {
        console.error(`Failed to process country ${country}:`, error);
        return [];
      }
    });

    // Wait for all countries to complete
    const allCountryResults = await Promise.all(countryPromises);
    const allResults = allCountryResults.flat();

    // Save summary
    const debugDir = path.join(process.cwd(), 'debug');
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const summaryPath = path.join(debugDir, `scraping-summary-${timestamp}.json`);
    
    const total = COUNTRIES.length * KEYWORDS.length;
    const summary = {
      scrapeTimestamp: new Date().toISOString(),
      totalCombinations: total,
      totalProcessed: allResults.length,
      results: allResults,
      statistics: {
        successful: allResults.filter(r => !r.error).length,
        failed: allResults.filter(r => r.error).length,
        totalLinks: allResults.reduce((sum, r) => sum + (r.linksCount || 0), 0)
      }
    };
    
    await fs.writeFile(summaryPath, JSON.stringify(summary, null, 2), 'utf8');
    console.log(`\n✅ Summary saved to: ${summaryPath}`);
    
    console.log('\n=== Final Summary ===');
    console.log(`Total processed: ${summary.totalProcessed}`);
    console.log(`Successful: ${summary.statistics.successful}`);
    console.log(`Failed: ${summary.statistics.failed}`);
    console.log(`Total links found: ${summary.statistics.totalLinks}`);

    return summary;
  } finally {
    // Close the single browser after all countries are done
    await browser.close();
    console.log('\n✅ Browser closed');
  }
}

// Run the scraper
if (require.main === module) {
  const args = process.argv.slice(2);
  
  if (args.length === 0) {
    // Process all countries and keywords
    scrapeAll()
      .then(() => {
        console.log('\n✅ All scraping completed successfully!');
        process.exit(0);
      })
      .catch(error => {
        console.error('\n❌ Scraping failed:', error);
        process.exit(1);
      });
  } else if (args.length === 2) {
    // Process single keyword and country: node debug-scraper.js "keyword" "US"
    const keyword = args[0];
    const country = args[1];
    scrapePage(keyword, country)
      .then(() => {
        console.log('\n✅ Scraping completed successfully!');
        process.exit(0);
      })
      .catch(error => {
        console.error('\n❌ Scraping failed:', error);
        process.exit(1);
      });
  } else {
    console.error('Usage: node debug-scraper.js [keyword] [country]');
    console.error('  No args: Process all countries and keywords');
    console.error('  2 args: Process single keyword and country');
    process.exit(1);
  }
}

module.exports = { scrapePage, scrapeAll, COUNTRIES, KEYWORDS };

