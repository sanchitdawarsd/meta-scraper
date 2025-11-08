/**
 * Lead Scraper from Debug Data
 * Processes debug JSON to find valid Facebook page links, filter by ad duration,
 * and crawl pages to extract contact information
 */

const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
const fs = require('fs').promises;
const path = require('path');

puppeteer.use(StealthPlugin());

// Contact extraction patterns (reused from ContactExtractor)
const patterns = {
  email: /([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z0-9_-]+)/gi,
  phone: /(\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/g,
  linkedin: /linkedin\.com\/(?:in|company)\/([a-zA-Z0-9_-]+)/gi,
  instagram: /instagram\.com\/([a-zA-Z0-9._]+)/gi,
  twitter: /twitter\.com\/([a-zA-Z0-9_]+)|x\.com\/([a-zA-Z0-9_]+)/gi,
  facebook: /facebook\.com\/([a-zA-Z0-9.]+)/gi
};

/**
 * Check if link text matches href (same word appears in both)
 */
function textMatchesHref(href, text) {
  if (!href || !text) return false;
  
  // Extract words from text (remove special chars, split by space)
  const textWords = text.toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter(word => word.length > 2); // Only words longer than 2 chars
  
  // Extract words from href (get the page name part)
  const hrefLower = href.toLowerCase();
  const pageNameMatch = hrefLower.match(/facebook\.com\/([^\/\?]+)/);
  if (!pageNameMatch) return false;
  
  const pageName = pageNameMatch[1].replace(/[^\w]/g, '');
  
  // Check if any word from text appears in page name
  for (const word of textWords) {
    if (pageName.includes(word) || word.includes(pageName.substring(0, 5))) {
      return true;
    }
  }
  
  return false;
}

/**
 * Parse date from "Started running on [date]" format
 */
function parseAdStartDate(text) {
  const datePatterns = [
    /Started running on (\d{1,2}\s+\w+\s+\d{4})/i,
    /Started running on (\w+\s+\d{1,2},?\s+\d{4})/i,
    /Started running on (\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})/i
  ];
  
  for (const pattern of datePatterns) {
    const match = text.match(pattern);
    if (match) {
      try {
        const dateStr = match[1];
        const date = new Date(dateStr);
        if (!isNaN(date.getTime())) {
          return date;
        }
      } catch (e) {
        // Try next pattern
      }
    }
  }
  
  return null;
}

/**
 * Calculate days since start date
 */
function calculateAdDuration(startDate) {
  if (!startDate) return 0;
  const now = new Date();
  const diffTime = Math.abs(now - startDate);
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays;
}

/**
 * Extract contact info from text
 */
function extractFromText(text, contactInfo) {
  if (!text) return;

  // Extract email
  const emailMatches = text.match(patterns.email);
  if (emailMatches && emailMatches.length > 0) {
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
      contactInfo.email = validEmails[0].toLowerCase().trim();
    }
  }

  // Extract phone
  const phoneMatches = text.match(patterns.phone);
  if (phoneMatches && phoneMatches.length > 0) {
    const validPhones = phoneMatches.filter(phone => {
      const cleaned = phone.replace(/[^\d]/g, '');
      return cleaned.length >= 10 && 
             (cleaned.length < 4 || parseInt(cleaned) < 1900 || parseInt(cleaned) > 2099);
    });
    if (validPhones.length > 0) {
      contactInfo.phone = validPhones[0].replace(/[^\d+]/g, '');
    }
  }

  // Extract social media
  const linkedinMatches = text.match(patterns.linkedin);
  if (linkedinMatches && linkedinMatches.length > 0) {
    const url = linkedinMatches[0];
    contactInfo.linkedinProfile = url.startsWith('http') ? url : `https://${url}`;
  }

  const instagramMatches = text.match(patterns.instagram);
  if (instagramMatches && instagramMatches.length > 0) {
    const url = instagramMatches[0];
    contactInfo.instagram = url.startsWith('http') ? url : `https://${url}`;
  }

  const twitterMatches = text.match(patterns.twitter);
  if (twitterMatches && twitterMatches.length > 0) {
    const url = twitterMatches[0];
    contactInfo.twitter = url.startsWith('http') ? url : `https://${url}`;
  }
}

/**
 * Crawl Facebook page to extract contact information
 */
async function crawlFacebookPage(browser, pageUrl) {
  const page = await browser.newPage();
  const contactInfo = {
    email: null,
    phone: null,
    website: null,
    linkedinProfile: null,
    linkedinCompany: null,
    instagram: null,
    twitter: null,
    facebook: pageUrl,
    followerCount: 0
  };

  try {
    console.log(`  Crawling: ${pageUrl}`);
    
    await page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
    await page.setViewport({ width: 1920, height: 1080 });

    await page.goto(pageUrl, {
      waitUntil: 'networkidle2',
      timeout: 30000
    }).catch(error => {
      console.log(`  Warning: Navigation timeout, trying domcontentloaded...`);
      return page.goto(pageUrl, { waitUntil: 'domcontentloaded', timeout: 15000 });
    });

    await page.waitForTimeout(3000);

    // Extract page data
    const pageData = await page.evaluate(() => {
      return {
        text: document.body.innerText,
        html: document.body.innerHTML,
        title: document.title,
        links: Array.from(document.querySelectorAll('a[href]')).map(a => ({
          href: a.getAttribute('href'),
          text: a.textContent.trim()
        }))
      };
    });

    // Extract from page text
    extractFromText(pageData.text, contactInfo);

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
      } else if (href.startsWith('mailto:')) {
        contactInfo.email = link.href.replace('mailto:', '');
      } else if (href.startsWith('tel:')) {
        contactInfo.phone = link.href.replace('tel:', '').replace(/[^\d+]/g, '');
      } else if (href.startsWith('http') && 
                 !href.includes('facebook.com') && 
                 !href.includes('instagram.com') &&
                 !href.includes('twitter.com') &&
                 !href.includes('linkedin.com') &&
                 !contactInfo.website) {
        contactInfo.website = link.href;
      }
    }

    // Try to extract follower count
    const followerMatch = pageData.text.match(/([\d,]+)\s+followers?/i);
    if (followerMatch) {
      contactInfo.followerCount = parseInt(followerMatch[1].replace(/,/g, ''));
    }

  } catch (error) {
    console.log(`  Error crawling ${pageUrl}: ${error.message}`);
  } finally {
    await page.close();
  }

  return contactInfo;
}

/**
 * Process debug JSON file and extract leads
 */
async function processDebugData(jsonFilePath) {
  console.log(`Reading debug data from: ${jsonFilePath}`);
  const jsonData = JSON.parse(await fs.readFile(jsonFilePath, 'utf8'));

  // Extract all links
  const links = jsonData.links || [];
  console.log(`Found ${links.length} total links`);

  // Extract all spans for ad duration info
  const spans = jsonData.spans || [];
  const allText = jsonData.allText || '';

  // Find valid Facebook page links
  const validLinks = [];
  const processedUrls = new Set();

  for (const link of links) {
    const href = link.href;
    const text = link.text;

    // Check if it's a Facebook page link
    if (!href || !href.includes('facebook.com/')) continue;
    if (href.includes('l.facebook.com') || href.includes('/l.php')) continue; // Skip redirect links
    if (href.includes('/ads/library') || href.includes('/privacy') || href.includes('/policies')) continue; // Skip navigation links
    
    // Normalize URL
    let normalizedUrl = href;
    if (!normalizedUrl.startsWith('http')) {
      normalizedUrl = 'https://www.facebook.com' + normalizedUrl;
    }
    
    // Remove trailing slash and query params for deduplication
    const cleanUrl = normalizedUrl.replace(/\/$/, '').split('?')[0];
    
    // Skip if already processed
    if (processedUrls.has(cleanUrl)) continue;
    processedUrls.add(cleanUrl);

    // Check if text matches href
    if (!textMatchesHref(href, text)) {
      continue;
    }

    // Find ad duration for this link
    // Look for "Started running on" patterns in spans that might be associated with this ad
    let adDuration = 0;
    let startDate = null;
    
    // Search for date patterns in spans - look for spans that contain date info
    // and might be near this link in the DOM structure
    for (const span of spans) {
      const spanText = span.text || '';
      if (spanText.includes('Started running')) {
        startDate = parseAdStartDate(spanText);
        if (startDate) {
          adDuration = calculateAdDuration(startDate);
          break; // Found a date, use it
        }
      }
    }
    
    // If not found in spans, try the full text (less accurate but better than nothing)
    if (!startDate) {
      const dateMatches = allText.match(/Started running on (\d{1,2}\s+\w+\s+\d{4})/gi);
      if (dateMatches && dateMatches.length > 0) {
        // Use the first match (in a real implementation, you'd need better association)
        startDate = parseAdStartDate(dateMatches[0]);
        if (startDate) {
          adDuration = calculateAdDuration(startDate);
        }
      }
    }

    validLinks.push({
      href: normalizedUrl,
      cleanUrl: cleanUrl,
      text: text,
      startDate: startDate,
      adDuration: adDuration
    });
  }

  console.log(`Found ${validLinks.length} valid Facebook page links (text matches href)`);
  
  // Filter by ad duration > 30 days
  const filteredLinks = validLinks.filter(link => {
    // Only include links with ad duration > 30 days
    // If duration is 0 or not found, skip it (we want only ads running >1 month)
    return link.adDuration > 30;
  });

  console.log(`After filtering by duration (>30 days): ${filteredLinks.length} links`);
  console.log(`\nProcessing ${filteredLinks.length} Facebook pages...\n`);

  // Initialize browser
  const browser = await puppeteer.launch({
    headless: false,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--window-size=1920,1080'
    ]
  });

  const leads = [];

  // Process each link
  for (let i = 0; i < filteredLinks.length; i++) {
    const link = filteredLinks[i];
    console.log(`[${i + 1}/${filteredLinks.length}] Processing: ${link.text}`);
    console.log(`  URL: ${link.cleanUrl}`);

    try {
      const contactInfo = await crawlFacebookPage(browser, link.cleanUrl);
      
      // Create lead object
      const lead = {
        businessName: link.text,
        facebookPageUrl: link.cleanUrl,
        adDurationDays: link.adDuration,
        adStartDate: link.startDate ? link.startDate.toISOString() : null,
        email: contactInfo.email,
        phone: contactInfo.phone,
        website: contactInfo.website,
        linkedinProfile: contactInfo.linkedinProfile,
        linkedinCompany: contactInfo.linkedinCompany,
        instagram: contactInfo.instagram,
        twitter: contactInfo.twitter,
        facebook: contactInfo.facebook,
        followerCount: contactInfo.followerCount,
        scrapedAt: new Date().toISOString()
      };

      leads.push(lead);

      // Log what we found
      const foundFields = [
        contactInfo.email && 'email',
        contactInfo.phone && 'phone',
        contactInfo.website && 'website',
        contactInfo.linkedinProfile && 'linkedin',
        contactInfo.instagram && 'instagram',
        contactInfo.twitter && 'twitter'
      ].filter(Boolean);
      
      console.log(`  Found: ${foundFields.join(', ') || 'none'}`);

      // Rate limiting
      await new Promise(resolve => setTimeout(resolve, 3000));

    } catch (error) {
      console.log(`  Error: ${error.message}`);
    }

    console.log('');
  }

  await browser.close();

  // Save leads
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const debugDir = path.join(process.cwd(), 'debug');
  
  // Save JSON
  const jsonPath = path.join(debugDir, `leads-${timestamp}.json`);
  await fs.writeFile(jsonPath, JSON.stringify(leads, null, 2), 'utf8');
  console.log(`\n✅ Saved ${leads.length} leads to: ${jsonPath}`);

  // Save CSV
  const csvPath = path.join(debugDir, `leads-${timestamp}.csv`);
  const csvHeaders = [
    'Business Name',
    'Facebook Page URL',
    'Ad Duration (Days)',
    'Ad Start Date',
    'Email',
    'Phone',
    'Website',
    'LinkedIn Profile',
    'LinkedIn Company',
    'Instagram',
    'Twitter',
    'Follower Count',
    'Scraped At'
  ];
  
  const csvRows = leads.map(lead => [
    `"${(lead.businessName || '').replace(/"/g, '""')}"`,
    `"${(lead.facebookPageUrl || '').replace(/"/g, '""')}"`,
    lead.adDurationDays || '',
    lead.adStartDate || '',
    `"${(lead.email || '').replace(/"/g, '""')}"`,
    `"${(lead.phone || '').replace(/"/g, '""')}"`,
    `"${(lead.website || '').replace(/"/g, '""')}"`,
    `"${(lead.linkedinProfile || '').replace(/"/g, '""')}"`,
    `"${(lead.linkedinCompany || '').replace(/"/g, '""')}"`,
    `"${(lead.instagram || '').replace(/"/g, '""')}"`,
    `"${(lead.twitter || '').replace(/"/g, '""')}"`,
    lead.followerCount || '',
    lead.scrapedAt || ''
  ]);
  
  const csvContent = [
    csvHeaders.join(','),
    ...csvRows.map(row => row.join(','))
  ].join('\n');
  
  await fs.writeFile(csvPath, csvContent, 'utf8');
  console.log(`✅ Saved CSV to: ${csvPath}`);

  // Print summary
  console.log('\n=== Summary ===');
  console.log(`Total leads: ${leads.length}`);
  const withEmail = leads.filter(l => l.email).length;
  const withPhone = leads.filter(l => l.phone).length;
  const withWebsite = leads.filter(l => l.website).length;
  const withLinkedIn = leads.filter(l => l.linkedinProfile || l.linkedinCompany).length;
  console.log(`Leads with email: ${withEmail}`);
  console.log(`Leads with phone: ${withPhone}`);
  console.log(`Leads with website: ${withWebsite}`);
  console.log(`Leads with LinkedIn: ${withLinkedIn}`);

  return leads;
}

// Main execution
async function main() {
  const args = process.argv.slice(2);
  
  if (args.length === 0) {
    // Find the most recent debug JSON file
    const debugDir = path.join(process.cwd(), 'debug');
    const files = await fs.readdir(debugDir);
    const jsonFiles = files
      .filter(f => f.startsWith('page-data-') && f.endsWith('.json'))
      .sort()
      .reverse();
    
    if (jsonFiles.length === 0) {
      console.error('No debug JSON files found. Run debug scraper first: npm run debug');
      process.exit(1);
    }
    
    const latestFile = path.join(debugDir, jsonFiles[0]);
    console.log(`Using latest debug file: ${jsonFiles[0]}\n`);
    await processDebugData(latestFile);
  } else {
    await processDebugData(args[0]);
  }
}

if (require.main === module) {
  main()
    .then(() => {
      console.log('\n✅ Lead scraping completed!');
      process.exit(0);
    })
    .catch(error => {
      console.error('\n❌ Lead scraping failed:', error);
      process.exit(1);
    });
}

module.exports = { processDebugData, crawlFacebookPage };

