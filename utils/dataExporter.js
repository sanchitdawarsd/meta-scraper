/**
 * Data Exporter Module
 * Exports lead data to CSV and JSON formats
 */

const fs = require('fs').promises;
const path = require('path');
const { createObjectCsvWriter } = require('csv-writer');
const { logger } = require('./logger');

class DataExporter {
  constructor(exportPath) {
    this.exportPath = exportPath;
    this.timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('T')[0];
  }

  async ensureExportDirectory() {
    try {
      await fs.mkdir(this.exportPath, { recursive: true });
    } catch (error) {
      logger.error('Error creating export directory:', error);
    }
  }

  async exportToCSV(leads) {
    await this.ensureExportDirectory();

    try {
      // Export all leads
      await this.writeCSV(leads, 'all-leads');

      // Export by category
      const hotLeads = leads.filter(l => l.leadCategory === 'Hot');
      const warmLeads = leads.filter(l => l.leadCategory === 'Warm');
      const coldLeads = leads.filter(l => l.leadCategory === 'Cold');

      if (hotLeads.length > 0) {
        await this.writeCSV(hotLeads, 'hot-leads');
      }

      if (warmLeads.length > 0) {
        await this.writeCSV(warmLeads, 'warm-leads');
      }

      if (coldLeads.length > 0) {
        await this.writeCSV(coldLeads, 'cold-leads');
      }

      logger.info(`CSV export complete: ${leads.length} leads exported`);

    } catch (error) {
      logger.error('Error exporting to CSV:', error);
      throw error;
    }
  }

  async writeCSV(leads, filename) {
    const filepath = path.join(this.exportPath, `${filename}_${this.timestamp}.csv`);

    const csvWriter = createObjectCsvWriter({
      path: filepath,
      header: [
        { id: 'leadCategory', title: 'Lead Category' },
        { id: 'leadScore', title: 'Lead Score' },
        { id: 'priority', title: 'Priority' },
        { id: 'businessName', title: 'Business Name' },
        { id: 'email', title: 'Email' },
        { id: 'phone', title: 'Phone' },
        { id: 'website', title: 'Website' },
        { id: 'linkedinProfile', title: 'LinkedIn Profile' },
        { id: 'linkedinCompany', title: 'LinkedIn Company' },
        { id: 'instagram', title: 'Instagram' },
        { id: 'facebook', title: 'Facebook' },
        { id: 'twitter', title: 'Twitter' },
        { id: 'category', title: 'Business Category' },
        { id: 'adDurationDays', title: 'Ad Duration (Days)' },
        { id: 'activeAdsCount', title: 'Active Ads Count' },
        { id: 'followerCount', title: 'Follower Count' },
        { id: 'mediaType', title: 'Media Type' },
        { id: 'adCopy', title: 'Ad Copy' },
        { id: 'callToAction', title: 'Call To Action' },
        { id: 'landingPageUrl', title: 'Landing Page URL' },
        { id: 'adSnapshotUrl', title: 'Ad Snapshot URL' },
        { id: 'pageUrl', title: 'Facebook Page URL' },
        { id: 'targetCountry', title: 'Country' },
        { id: 'platforms', title: 'Platforms' },
        { id: 'contentQualityScore', title: 'Content Quality Score' },
        { id: 'contentIssues', title: 'Content Issues' },
        { id: 'scoringNotes', title: 'Scoring Notes' },
        { id: 'adStartDate', title: 'Ad Start Date' },
        { id: 'scrapedAt', title: 'Scraped At' }
      ]
    });

    // Prepare records
    const records = leads.map(lead => ({
      ...lead,
      platforms: Array.isArray(lead.platforms) ? lead.platforms.join(', ') : lead.platforms,
      contentQualityScore: lead.contentQuality?.qualityScore || 'N/A',
      contentIssues: Array.isArray(lead.contentQuality?.issues) 
        ? lead.contentQuality.issues.join('; ') 
        : 'None',
      scoringNotes: Array.isArray(lead.scoringNotes) 
        ? lead.scoringNotes.join(' | ') 
        : lead.scoringNotes
    }));

    await csvWriter.writeRecords(records);
    logger.info(`Created CSV: ${filepath}`);
  }

  async exportToJSON(leads) {
    await this.ensureExportDirectory();

    try {
      // Export all leads
      await this.writeJSON(leads, 'all-leads');

      // Export by category
      const hotLeads = leads.filter(l => l.leadCategory === 'Hot');
      const warmLeads = leads.filter(l => l.leadCategory === 'Warm');
      const coldLeads = leads.filter(l => l.leadCategory === 'Cold');

      if (hotLeads.length > 0) {
        await this.writeJSON(hotLeads, 'hot-leads');
      }

      if (warmLeads.length > 0) {
        await this.writeJSON(warmLeads, 'warm-leads');
      }

      if (coldLeads.length > 0) {
        await this.writeJSON(coldLeads, 'cold-leads');
      }

      // Export summary statistics
      await this.exportSummary(leads);

      logger.info(`JSON export complete: ${leads.length} leads exported`);

    } catch (error) {
      logger.error('Error exporting to JSON:', error);
      throw error;
    }
  }

  async writeJSON(leads, filename) {
    const filepath = path.join(this.exportPath, `${filename}_${this.timestamp}.json`);
    const jsonData = JSON.stringify(leads, null, 2);
    await fs.writeFile(filepath, jsonData, 'utf8');
    logger.info(`Created JSON: ${filepath}`);
  }

  async exportSummary(leads) {
    const summary = {
      exportDate: new Date().toISOString(),
      totalLeads: leads.length,
      byCategory: {
        hot: leads.filter(l => l.leadCategory === 'Hot').length,
        warm: leads.filter(l => l.leadCategory === 'Warm').length,
        cold: leads.filter(l => l.leadCategory === 'Cold').length
      },
      averageScore: leads.length > 0
        ? leads.reduce((sum, l) => sum + l.leadScore, 0) / leads.length
        : 0,
      contactability: {
        withEmail: leads.filter(l => l.email).length,
        withLinkedIn: leads.filter(l => l.linkedinProfile).length,
        withPhone: leads.filter(l => l.phone).length,
        withWebsite: leads.filter(l => l.website).length,
        fullyContactable: leads.filter(l => l.email && l.linkedinProfile && l.phone).length
      },
      adMetrics: {
        averageDuration: leads.length > 0
          ? Math.round(leads.reduce((sum, l) => sum + (l.adDurationDays || 0), 0) / leads.length)
          : 0,
        totalActiveAds: leads.reduce((sum, l) => sum + (l.activeAdsCount || 0), 0),
        averageActiveAds: leads.length > 0
          ? Math.round(leads.reduce((sum, l) => sum + (l.activeAdsCount || 0), 0) / leads.length * 10) / 10
          : 0
      },
      contentAnalysis: {
        needsVideoContent: leads.filter(l => 
          l.contentQuality?.issues?.includes('Not video content')
        ).length,
        poorQualityContent: leads.filter(l => 
          l.contentQuality?.qualityScore < 5
        ).length
      },
      topOpportunities: leads
        .sort((a, b) => b.leadScore - a.leadScore)
        .slice(0, 20)
        .map(l => ({
          businessName: l.businessName,
          score: l.leadScore,
          category: l.leadCategory,
          email: l.email,
          linkedinProfile: l.linkedinProfile,
          reasons: l.scoringNotes
        }))
    };

    const filepath = path.join(this.exportPath, `summary_${this.timestamp}.json`);
    await fs.writeFile(filepath, JSON.stringify(summary, null, 2), 'utf8');
    logger.info(`Created summary: ${filepath}`);
  }

  async exportToCRM(leads, crmFormat = 'hubspot') {
    // Future implementation for CRM-specific formats
    // Supports: HubSpot, Salesforce, Pipedrive, etc.
    logger.info(`CRM export for ${crmFormat} - Coming soon`);
  }

  async exportEmailList(leads, category = 'all') {
    await this.ensureExportDirectory();

    let filteredLeads = leads;
    if (category !== 'all') {
      filteredLeads = leads.filter(l => 
        l.leadCategory.toLowerCase() === category.toLowerCase()
      );
    }

    const emailList = filteredLeads
      .filter(l => l.email)
      .map(l => ({
        email: l.email,
        firstName: this.extractFirstName(l.businessName),
        businessName: l.businessName,
        website: l.website,
        linkedinProfile: l.linkedinProfile
      }));

    const filepath = path.join(
      this.exportPath, 
      `email-list_${category}_${this.timestamp}.json`
    );
    
    await fs.writeFile(filepath, JSON.stringify(emailList, null, 2), 'utf8');
    logger.info(`Created email list: ${filepath} (${emailList.length} contacts)`);

    return emailList;
  }

  extractFirstName(businessName) {
    if (!businessName) return '';
    
    // Simple first name extraction (you may want to improve this)
    const words = businessName.split(' ');
    return words[0];
  }

  getExportPaths() {
    return {
      all: path.join(this.exportPath, `all-leads_${this.timestamp}.csv`),
      hot: path.join(this.exportPath, `hot-leads_${this.timestamp}.csv`),
      warm: path.join(this.exportPath, `warm-leads_${this.timestamp}.csv`),
      cold: path.join(this.exportPath, `cold-leads_${this.timestamp}.csv`),
      summary: path.join(this.exportPath, `summary_${this.timestamp}.json`)
    };
  }
}

module.exports = { DataExporter };
