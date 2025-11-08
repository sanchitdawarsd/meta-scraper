/**
 * Lead Scorer Module
 * Scores leads based on multiple factors to categorize as Hot, Warm, or Cold
 */

const { logger } = require('./logger');

class LeadScorer {
  constructor() {
    this.weights = {
      adDuration: 3,        // Long-running ads = serious advertisers
      contactInfo: 2.5,     // More contact info = easier to reach
      contentQuality: 2,    // Poor quality = opportunity
      businessSize: 1.5,    // Mid-size = ideal target
      activeAds: 2          // Multiple ads = higher budget
    };
  }

  scoreLead(lead) {
    let totalScore = 0;
    const scoreBreakdown = {};

    // 1. Score based on ad duration (0-3 points)
    const durationScore = this.scoreAdDuration(lead.adDurationDays);
    totalScore += durationScore * this.weights.adDuration;
    scoreBreakdown.adDuration = durationScore;

    // 2. Score based on contact information availability (0-3 points)
    const contactScore = this.scoreContactInfo(lead);
    totalScore += contactScore * this.weights.contactInfo;
    scoreBreakdown.contactInfo = contactScore;

    // 3. Score based on content quality (0-3 points)
    const contentScore = this.scoreContentQuality(lead);
    totalScore += contentScore * this.weights.contentQuality;
    scoreBreakdown.contentQuality = contentScore;

    // 4. Score based on business size (0-3 points)
    const sizeScore = this.scoreBusinessSize(lead);
    totalScore += sizeScore * this.weights.businessSize;
    scoreBreakdown.businessSize = sizeScore;

    // 5. Score based on number of active ads (0-3 points)
    const activeAdsScore = this.scoreActiveAds(lead.activeAdsCount);
    totalScore += activeAdsScore * this.weights.activeAds;
    scoreBreakdown.activeAds = activeAdsScore;

    // Normalize to 0-10 scale
    const maxPossibleScore = Object.values(this.weights).reduce((a, b) => a + b, 0) * 3;
    const normalizedScore = (totalScore / maxPossibleScore) * 10;
    const finalScore = Math.round(normalizedScore * 10) / 10; // Round to 1 decimal

    // Categorize lead
    let category = 'Cold';
    let priority = 3;
    
    if (finalScore >= 7.5) {
      category = 'Hot';
      priority = 1;
    } else if (finalScore >= 5) {
      category = 'Warm';
      priority = 2;
    }

    return {
      ...lead,
      leadScore: finalScore,
      leadCategory: category,
      priority: priority,
      scoreBreakdown: scoreBreakdown,
      scoringNotes: this.generateScoringNotes(lead, scoreBreakdown)
    };
  }

  scoreAdDuration(durationDays) {
    // Ads running 60+ days = serious advertisers with proven ROI
    if (durationDays >= 90) return 3;      // 3+ months = excellent
    if (durationDays >= 60) return 2.5;    // 2-3 months = very good
    if (durationDays >= 30) return 2;      // 1-2 months = good
    if (durationDays >= 14) return 1;      // 2-4 weeks = okay
    return 0.5;                             // Less than 2 weeks = new/testing
  }

  scoreContactInfo(lead) {
    let score = 0;
    let maxScore = 3;

    // Email is most valuable (1.5 points)
    if (lead.email) {
      score += 1.5;
    }

    // LinkedIn profile (founder/owner) is second most valuable (1 point)
    if (lead.linkedinProfile) {
      score += 1;
    } else if (lead.linkedinCompany) {
      score += 0.5; // Company page is less valuable than personal profile
    }

    // Phone number (0.5 points)
    if (lead.phone) {
      score += 0.5;
    }

    // Website gives us more info (0.3 points)
    if (lead.website) {
      score += 0.3;
    }

    // Social media presence (0.2 points)
    if (lead.instagram || lead.twitter) {
      score += 0.2;
    }

    return Math.min(score, maxScore);
  }

  scoreContentQuality(lead) {
    // Lower quality content = bigger opportunity for our services
    const contentQuality = lead.contentQuality || { qualityScore: 5, issues: [] };
    const issues = contentQuality.issues || [];

    let score = 0;

    // More quality issues = more opportunity (inverse scoring)
    if (issues.length >= 3) {
      score = 3;    // Multiple issues = great opportunity
    } else if (issues.length === 2) {
      score = 2.5;  // Some issues = good opportunity
    } else if (issues.length === 1) {
      score = 2;    // One issue = moderate opportunity
    } else {
      score = 1;    // No obvious issues = less opportunity
    }

    // Bonus points for specific high-opportunity issues
    if (issues.includes('Not video content')) {
      score += 0.5; // They need video help!
    }

    if (issues.includes('Short ad copy')) {
      score += 0.3; // They need copywriting help
    }

    return Math.min(score, 3);
  }

  scoreBusinessSize(lead) {
    // We want mid-size businesses (not too small, not too large)
    const followerCount = lead.followerCount || 0;

    if (followerCount >= 5000 && followerCount <= 50000) {
      return 3;      // Sweet spot: established but not enterprise
    } else if (followerCount >= 1000 && followerCount < 5000) {
      return 2.5;    // Growing businesses
    } else if (followerCount >= 50000 && followerCount <= 100000) {
      return 2;      // Larger but still reachable
    } else if (followerCount >= 500 && followerCount < 1000) {
      return 1.5;    // Small but active
    } else if (followerCount > 100000) {
      return 1;      // Too large (likely have in-house team)
    } else {
      return 1;      // Very small (limited budget)
    }
  }

  scoreActiveAds(activeAdsCount) {
    // Multiple active ads = higher budget and serious about advertising
    if (activeAdsCount >= 10) return 3;      // Running many ads = big budget
    if (activeAdsCount >= 5) return 2.5;     // Several ads = good budget
    if (activeAdsCount >= 3) return 2;       // Multiple ads = testing
    if (activeAdsCount >= 2) return 1.5;     // Couple ads = moderate spend
    return 1;                                 // Single ad = minimal spend
  }

  generateScoringNotes(lead, scoreBreakdown) {
    const notes = [];

    // Ad Duration notes
    if (lead.adDurationDays >= 90) {
      notes.push('✅ Ads running 3+ months - proven advertiser with ROI');
    } else if (lead.adDurationDays >= 60) {
      notes.push('✅ Ads running 2+ months - consistent advertiser');
    } else if (lead.adDurationDays < 30) {
      notes.push('⚠️ New advertiser - may be testing');
    }

    // Contact Info notes
    if (lead.email && lead.linkedinProfile) {
      notes.push('✅ Email & LinkedIn profile found - easy to reach decision maker');
    } else if (lead.email) {
      notes.push('✅ Email found - direct contact available');
    } else if (lead.linkedinProfile) {
      notes.push('✅ LinkedIn profile found - can send InMail');
    } else {
      notes.push('⚠️ Limited contact info - may need more research');
    }

    // Content Quality notes
    const issues = lead.contentQuality?.issues || [];
    if (issues.length > 0) {
      notes.push(`🎯 Content opportunity: ${issues.join(', ')}`);
    }

    // Business Size notes
    const followers = lead.followerCount || 0;
    if (followers >= 5000 && followers <= 50000) {
      notes.push('✅ Ideal business size - established but reachable');
    } else if (followers > 100000) {
      notes.push('⚠️ Large following - may have in-house team');
    } else if (followers < 1000) {
      notes.push('⚠️ Small following - limited budget possible');
    }

    // Active Ads notes
    if (lead.activeAdsCount >= 5) {
      notes.push(`✅ Running ${lead.activeAdsCount} active ads - significant budget`);
    } else if (lead.activeAdsCount >= 3) {
      notes.push(`✅ Running ${lead.activeAdsCount} ads - testing & scaling`);
    }

    // Media Type notes
    if (lead.mediaType !== 'VIDEO' && lead.mediaType !== 'video') {
      notes.push('🎯 Not using video - perfect for our video content services');
    }

    return notes;
  }

  // Batch scoring for multiple leads
  scoreLeads(leads) {
    return leads.map(lead => this.scoreLead(lead));
  }

  // Sort leads by priority (Hot first, then Warm, then Cold)
  sortLeadsByPriority(leads) {
    return leads.sort((a, b) => {
      if (a.priority !== b.priority) {
        return a.priority - b.priority; // Lower priority number = higher priority
      }
      return b.leadScore - a.leadScore; // Within same category, sort by score
    });
  }

  // Filter leads by category
  filterLeadsByCategory(leads, category) {
    return leads.filter(lead => lead.leadCategory === category);
  }

  // Get statistics
  getLeadStatistics(leads) {
    const hot = leads.filter(l => l.leadCategory === 'Hot').length;
    const warm = leads.filter(l => l.leadCategory === 'Warm').length;
    const cold = leads.filter(l => l.leadCategory === 'Cold').length;

    const avgScore = leads.length > 0
      ? leads.reduce((sum, l) => sum + l.leadScore, 0) / leads.length
      : 0;

    const withEmail = leads.filter(l => l.email).length;
    const withLinkedIn = leads.filter(l => l.linkedinProfile).length;
    const withPhone = leads.filter(l => l.phone).length;

    return {
      total: leads.length,
      hot: hot,
      warm: warm,
      cold: cold,
      averageScore: Math.round(avgScore * 10) / 10,
      contactability: {
        withEmail: withEmail,
        withLinkedIn: withLinkedIn,
        withPhone: withPhone,
        withAllThree: leads.filter(l => l.email && l.linkedinProfile && l.phone).length
      }
    };
  }
}

module.exports = { LeadScorer };
