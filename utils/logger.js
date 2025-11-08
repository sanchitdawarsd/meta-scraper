/**
 * Logger Module
 * Provides consistent logging throughout the application
 */

const fs = require('fs');
const path = require('path');

class Logger {
  constructor() {
    this.logDir = './logs';
    this.logFile = path.join(this.logDir, `scraper_${this.getDateString()}.log`);
    this.ensureLogDirectory();
  }

  ensureLogDirectory() {
    if (!fs.existsSync(this.logDir)) {
      fs.mkdirSync(this.logDir, { recursive: true });
    }
  }

  getDateString() {
    const now = new Date();
    return now.toISOString().split('T')[0];
  }

  getTimestamp() {
    return new Date().toISOString();
  }

  formatMessage(level, message, data = null) {
    const timestamp = this.getTimestamp();
    let logMessage = `[${timestamp}] [${level}] ${message}`;
    
    if (data) {
      logMessage += `\n${JSON.stringify(data, null, 2)}`;
    }
    
    return logMessage;
  }

  writeToFile(message) {
    try {
      fs.appendFileSync(this.logFile, message + '\n', 'utf8');
    } catch (error) {
      console.error('Failed to write to log file:', error);
    }
  }

  info(message, data = null) {
    const formatted = this.formatMessage('INFO', message, data);
    console.log(`ℹ️  ${message}`);
    this.writeToFile(formatted);
  }

  success(message, data = null) {
    const formatted = this.formatMessage('SUCCESS', message, data);
    console.log(`✅ ${message}`);
    this.writeToFile(formatted);
  }

  warn(message, data = null) {
    const formatted = this.formatMessage('WARN', message, data);
    console.warn(`⚠️  ${message}`);
    this.writeToFile(formatted);
  }

  error(message, error = null) {
    const errorData = error ? {
      message: error.message,
      stack: error.stack
    } : null;
    
    const formatted = this.formatMessage('ERROR', message, errorData);
    console.error(`❌ ${message}`);
    if (error) {
      console.error(error);
    }
    this.writeToFile(formatted);
  }

  debug(message, data = null) {
    if (process.env.DEBUG === 'true') {
      const formatted = this.formatMessage('DEBUG', message, data);
      console.log(`🔍 ${message}`);
      this.writeToFile(formatted);
    }
  }
}

// Singleton instance
const logger = new Logger();

module.exports = { logger, Logger };
