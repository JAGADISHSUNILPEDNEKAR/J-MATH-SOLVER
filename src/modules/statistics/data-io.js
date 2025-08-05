// src/modules/statistics/data-io.js - Data Input/Output
const fs = require('fs').promises;
const path = require('path');
const csv = require('csv-parser');
const { createObjectCsvWriter } = require('csv-writer');
const { Readable } = require('stream');

class DataIO {
  constructor() {
    this.supportedFormats = ['csv', 'json', 'txt'];
  }

  async loadData(filePath, options = {}) {
    const ext = path.extname(filePath).toLowerCase().slice(1);
    
    switch (ext) {
      case 'csv':
        return await this.loadCSV(filePath, options);
      case 'json':
        return await this.loadJSON(filePath, options);
      case 'txt':
        return await this.loadText(filePath, options);
      default:
        throw new Error(`Unsupported file format: ${ext}`);
    }
  }

  async loadCSV(filePath, options = {}) {
    const { 
      headers = true, 
      delimiter = ',',
      columns = null,
      skipRows = 0
    } = options;

    return new Promise((resolve, reject) => {
      const results = [];
      const stream = Readable.from(fs.readFile(filePath, 'utf8'));
      
      stream
        .pipe(csv({
          headers: headers,
          separator: delimiter,
          skipLines: skipRows
        }))
        .on('data', (row) => {
          if (columns) {
            // Extract only specified columns
            const filtered = {};
            columns.forEach(col => {
              if (row[col] !== undefined) {
                filtered[col] = this.parseValue(row[col]);
              }
            });
            results.push(filtered);
          } else {
            // Parse all values
            const parsed = {};
            for (const [key, value] of Object.entries(row)) {
              parsed[key] = this.parseValue(value);
            }
            results.push(parsed);
          }
        })
        .on('end', () => {
          resolve(this.formatData(results, options));
        })
        .on('error', reject);
    });
  }

  async loadJSON(filePath, options = {}) {
    const content = await fs.readFile(filePath, 'utf8');
    const data = JSON.parse(content);
    
    return this.formatData(data, options);
  }

  async loadText(filePath, options = {}) {
    const { delimiter = /\s+/, skipRows = 0 } = options;
    const content = await fs.readFile(filePath, 'utf8');
    const lines = content.trim().split('\n').slice(skipRows);
    
    const data = lines.map(line => {
      return line.trim().split(delimiter).map(v => this.parseValue(v));
    });
    
    return this.formatData(data, options);
  }

  async saveData(data, filePath, options = {}) {
    const ext = path.extname(filePath).toLowerCase().slice(1);
    
    switch (ext) {
      case 'csv':
        return await this.saveCSV(data, filePath, options);
      case 'json':
        return await this.saveJSON(data, filePath, options);
      case 'txt':
        return await this.saveText(data, filePath, options);
      default:
        throw new Error(`Unsupported file format: ${ext}`);
    }
  }

  async saveCSV(data, filePath, options = {}) {
    const { headers = true, delimiter = ',' } = options;
    
    if (Array.isArray(data) && data.length > 0) {
      if (typeof data[0] === 'object') {
        // Array of objects
        const header = Object.keys(data[0]).map(key => ({ id: key, title: key }));
        
        const csvWriter = createObjectCsvWriter({
          path: filePath,
          header: header,
          fieldDelimiter: delimiter
        });
        
        await csvWriter.writeRecords(data);
      } else {
        // Array of arrays or values
        const content = data.map(row => 
          Array.isArray(row) ? row.join(delimiter) : String(row)
        ).join('\n');
        
        await fs.writeFile(filePath, content);
      }
    }
  }

  async saveJSON(data, filePath, options = {}) {
    const { pretty = true } = options;
    const content = pretty ? JSON.stringify(data, null, 2) : JSON.stringify(data);
    await fs.writeFile(filePath, content);
  }

  async saveText(data, filePath, options = {}) {
    const { delimiter = '\t' } = options;
    
    let content;
    if (Array.isArray(data)) {
      content = data.map(row => 
        Array.isArray(row) ? row.join(delimiter) : String(row)
      ).join('\n');
    } else {
      content = String(data);
    }
    
    await fs.writeFile(filePath, content);
  }

  // Data transformation utilities
  parseValue(value) {
    // Try to parse as number
    const num = Number(value);
    if (!isNaN(num) && value.trim() !== '') {
      return num;
    }
    
    // Try to parse as boolean
    if (value.toLowerCase() === 'true') return true;
    if (value.toLowerCase() === 'false') return false;
    
    // Try to parse as date
    const date = new Date(value);
    if (!isNaN(date.getTime()) && value.includes('-') || value.includes('/')) {
      return date;
    }
    
    // Return as string
    return value;
  }

  formatData(data, options = {}) {
    const { format = 'auto' } = options;
    
    if (format === 'array') {
      // Convert to flat array
      if (Array.isArray(data)) {
        if (data.length > 0 && typeof data[0] === 'object') {
          // Extract first numeric column
          const numericCol = Object.keys(data[0]).find(key => 
            typeof data[0][key] === 'number'
          );
          return data.map(row => row[numericCol]);
        }
        return data.flat();
      }
    } else if (format === 'matrix') {
      // Convert to 2D array
      if (Array.isArray(data) && data.length > 0 && typeof data[0] === 'object') {
        const keys = Object.keys(data[0]);
        return data.map(row => keys.map(key => row[key]));
      }
    } else if (format === 'columns') {
      // Convert to column-wise format
      if (Array.isArray(data) && data.length > 0 && typeof data[0] === 'object') {
        const columns = {};
        Object.keys(data[0]).forEach(key => {
          columns[key] = data.map(row => row[key]);
        });
        return columns;
      }
    }
    
    // Return as-is
    return data;
  }

  // Data validation
  validateData(data, schema = {}) {
    const errors = [];
    
    if (schema.required && (!data || data.length === 0)) {
      errors.push('Data is required');
    }
    
    if (schema.minLength && data.length < schema.minLength) {
      errors.push(`Data must have at least ${schema.minLength} items`);
    }
    
    if (schema.maxLength && data.length > schema.maxLength) {
      errors.push(`Data must have at most ${schema.maxLength} items`);
    }
    
    if (schema.type === 'numeric') {
      const nonNumeric = data.filter(v => typeof v !== 'number');
      if (nonNumeric.length > 0) {
        errors.push(`Found ${nonNumeric.length} non-numeric values`);
      }
    }
    
    return {
      valid: errors.length === 0,
      errors: errors
    };
  }

  // Data cleaning
  cleanData(data, options = {}) {
    const { 
      removeNaN = true,
      removeOutliers = false,
      outlierMethod = 'iqr',
      outlierThreshold = 1.5
    } = options;
    
    let cleaned = [...data];
    
    if (removeNaN) {
      cleaned = cleaned.filter(v => !isNaN(v) && v !== null && v !== undefined);
    }
    
    if (removeOutliers && cleaned.length > 0) {
      const sorted = [...cleaned].sort((a, b) => a - b);
      const q1 = sorted[Math.floor(sorted.length * 0.25)];
      const q3 = sorted[Math.floor(sorted.length * 0.75)];
      const iqr = q3 - q1;
      
      if (outlierMethod === 'iqr') {
        const lower = q1 - outlierThreshold * iqr;
        const upper = q3 + outlierThreshold * iqr;
        cleaned = cleaned.filter(v => v >= lower && v <= upper);
      } else if (outlierMethod === 'zscore') {
        const mean = cleaned.reduce((a, b) => a + b, 0) / cleaned.length;
        const std = Math.sqrt(
          cleaned.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / cleaned.length
        );
        cleaned = cleaned.filter(v => Math.abs((v - mean) / std) <= outlierThreshold);
      }
    }
    
    return cleaned;
  }

  // Data aggregation
  aggregate(data, groupBy, operations) {
    const groups = {};
    
    // Group data
    data.forEach(row => {
      const key = row[groupBy];
      if (!groups[key]) {
        groups[key] = [];
      }
      groups[key].push(row);
    });
    
    // Apply operations
    const results = [];
    for (const [key, group] of Object.entries(groups)) {
      const result = { [groupBy]: key };
      
      for (const [field, operation] of Object.entries(operations)) {
        const values = group.map(row => row[field]).filter(v => v !== undefined);
        
        switch (operation) {
          case 'sum':
            result[`${field}_sum`] = values.reduce((a, b) => a + b, 0);
            break;
          case 'mean':
            result[`${field}_mean`] = values.reduce((a, b) => a + b, 0) / values.length;
            break;
          case 'min':
            result[`${field}_min`] = Math.min(...values);
            break;
          case 'max':
            result[`${field}_max`] = Math.max(...values);
            break;
          case 'count':
            result[`${field}_count`] = values.length;
            break;
        }
      }
      
      results.push(result);
    }
    
    return results;
  }
}

module.exports = DataIO;