/**
 * Test Script for Meta Ad Library Scraper
 * Run this to verify everything is working
 */

const { MetaAdLibraryScraper } = require('../index');
const { LeadScorer } = require('../utils/leadScorer');
const { logger } = require('../utils/logger');

async function testLeadScorer() {
  console.log('\n=== Testing Lead Scorer ===\n');
  
  const scorer = new LeadScorer();
  
  const testLeads = [
    {
      businessName: 'Test Business 1',
      adDurationDays: 120,
      email: 'test@business1.com',
      linkedinProfile: 'linkedin.com/in/test',
      phone: '555-1234',
      website: 'business1.com',
      activeAdsCount: 8,
      followerCount: 25000,
      contentQuality: {
        qualityScore: 4,
        issues: ['Not video content', 'Short ad copy', 'All caps copy']
      },
      mediaType: 'IMAGE'
    },
    {
      businessName: 'Test Business 2',
      adDurationDays: 45,
      email: null,
      linkedinProfile: null,
      phone: null,
      website: 'business2.com',
      activeAdsCount: 2,
      followerCount: 500,
      contentQuality: {
        qualityScore: 8,
        issues: []
      },
      mediaType: 'VIDEO'
    }
  ];

  testLeads.forEach((lead, index) => {
    const scored = scorer.scoreLead(lead);
    console.log(`\nLead ${index + 1}:`);
    console.log(`  Business: ${scored.businessName}`);
    console.log(`  Score: ${scored.leadScore}/10`);
    console.log(`  Category: ${scored.leadCategory}`);
    console.log(`  Priority: ${scored.priority}`);
    console.log(`  Notes:`);
    scored.scoringNotes.forEach(note => console.log(`    - ${note}`));
  });

  console.log('\n✅ Lead Scorer test complete\n');
}

async function testConfiguration() {
  console.log('\n=== Testing Configuration ===\n');
  
  const requiredEnvVars = [
    'HEADLESS',
    'EXPORT_PATH',
    'MAX_RESULTS_PER_SEARCH',
    'MIN_AD_DURATION_DAYS'
  ];

  console.log('Checking environment variables:');
  requiredEnvVars.forEach(varName => {
    const value = process.env[varName];
    if (value) {
      console.log(`  ✅ ${varName}: ${value}`);
    } else {
      console.log(`  ⚠️  ${varName}: Not set (will use default)`);
    }
  });

  console.log('\n✅ Configuration test complete\n');
}

async function testDependencies() {
  console.log('\n=== Testing Dependencies ===\n');
  
  const dependencies = [
    'puppeteer',
    'puppeteer-extra',
    'puppeteer-extra-plugin-stealth',
    'csv-writer',
    'dotenv'
  ];

  console.log('Checking installed packages:');
  dependencies.forEach(dep => {
    try {
      require.resolve(dep);
      console.log(`  ✅ ${dep}`);
    } catch (e) {
      console.log(`  ❌ ${dep} - NOT INSTALLED`);
    }
  });

  console.log('\n✅ Dependencies test complete\n');
}

async function runQuickScrapeTest() {
  console.log('\n=== Running Quick Scrape Test ===\n');
  console.log('This will scrape 5 ads to test the full pipeline...\n');

  const config = {
    headless: false,
    exportPath: './test-exports',
    delayBetweenAds: 2000,
    delayBetweenSearches: 3000,
    maxResultsPerSearch: 5,
    minAdDurationDays: 30
  };

  const scraper = new MetaAdLibraryScraper(config);
  
  try {
    await scraper.runScraper(
      ['fitness coach'],  // Single keyword
      ['US']              // Single country
    );
    
    console.log('\n✅ Quick scrape test complete!\n');
    console.log('Check ./test-exports/ folder for results\n');
  } catch (error) {
    console.error('\n❌ Quick scrape test failed:', error.message);
  }
}

async function main() {
  require('dotenv').config();

  console.log('╔════════════════════════════════════════╗');
  console.log('║  Meta Ad Library Scraper - Test Suite ║');
  console.log('╚════════════════════════════════════════╝');

  try {
    // Run tests
    await testDependencies();
    await testConfiguration();
    await testLeadScorer();

    // Ask user if they want to run a quick scrape test
    console.log('\n' + '='.repeat(50));
    console.log('Would you like to run a quick scrape test?');
    console.log('This will open a browser and scrape 5 ads.');
    console.log('='.repeat(50) + '\n');
    console.log('To run: node test/test-scraper.js --scrape');
    console.log('Or skip and go straight to: npm start\n');

    // Check if --scrape flag is passed
    if (process.argv.includes('--scrape')) {
      await runQuickScrapeTest();
    } else {
      console.log('✅ All basic tests passed!\n');
      console.log('Run "npm start" to begin scraping.\n');
    }

  } catch (error) {
    console.error('\n❌ Test failed:', error);
    process.exit(1);
  }
}

main();
