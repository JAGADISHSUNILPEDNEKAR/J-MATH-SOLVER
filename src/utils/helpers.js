// src/utils/helpers.js - Helper Functions

// Math utilities
function isNumeric(value) {
    return !isNaN(parseFloat(value)) && isFinite(value);
  }
  
  function roundTo(value, decimals = 6) {
    return Math.round(value * Math.pow(10, decimals)) / Math.pow(10, decimals);
  }
  
  function formatNumber(num, options = {}) {
    const { 
      precision = 6, 
      notation = 'standard',
      trimZeros = true 
    } = options;
    
    if (notation === 'scientific' && Math.abs(num) > 1e6) {
      return num.toExponential(precision);
    }
    
    let formatted = num.toFixed(precision);
    
    if (trimZeros) {
      formatted = formatted.replace(/\.?0+$/, '');
    }
    
    return formatted;
  }
  
  // Array utilities
  function flatten(arr) {
    return arr.reduce((flat, item) => 
      flat.concat(Array.isArray(item) ? flatten(item) : item), []
    );
  }
  
  function reshape(arr, shape) {
    const flat = flatten(arr);
    
    if (shape.length === 1) {
      return flat.slice(0, shape[0]);
    }
    
    const result = [];
    let index = 0;
    
    for (let i = 0; i < shape[0]; i++) {
      const row = [];
      for (let j = 0; j < shape[1]; j++) {
        row.push(flat[index++] || 0);
      }
      result.push(row);
    }
    
    return result;
  }
  
  function transpose(matrix) {
    if (!Array.isArray(matrix[0])) {
      return matrix;
    }
    
    return matrix[0].map((_, colIndex) => 
      matrix.map(row => row[colIndex])
    );
  }
  
  function dotProduct(a, b) {
    if (a.length !== b.length) {
      throw new Error('Arrays must have same length for dot product');
    }
    
    return a.reduce((sum, val, i) => sum + val * b[i], 0);
  }
  
  // String utilities
  function parseNumberList(str) {
    return str
      .split(/[\s,;]+/)
      .filter(s => s.length > 0)
      .map(s => parseFloat(s))
      .filter(n => !isNaN(n));
  }
  
  function formatMatrix(matrix, options = {}) {
    const { delimiter = ' ', rowDelimiter = '\n' } = options;
    
    if (!Array.isArray(matrix[0])) {
      return matrix.join(delimiter);
    }
    
    return matrix
      .map(row => row.join(delimiter))
      .join(rowDelimiter);
  }
  
  // Type checking
  function isMatrix(obj) {
    return Array.isArray(obj) && 
           obj.length > 0 && 
           Array.isArray(obj[0]);
  }
  
  function isVector(obj) {
    return Array.isArray(obj) && 
           obj.length > 0 && 
           !Array.isArray(obj[0]);
  }
  
  function isSquareMatrix(matrix) {
    return isMatrix(matrix) && 
           matrix.length === matrix[0].length;
  }
  
  // Mathematical utilities
  function factorial(n) {
    if (n < 0) return NaN;
    if (n === 0 || n === 1) return 1;
    
    let result = 1;
    for (let i = 2; i <= n; i++) {
      result *= i;
    }
    return result;
  }
  
  function combinations(n, k) {
    if (k > n) return 0;
    if (k === 0 || k === n) return 1;
    
    return factorial(n) / (factorial(k) * factorial(n - k));
  }
  
  function gcd(a, b) {
    a = Math.abs(a);
    b = Math.abs(b);
    
    while (b !== 0) {
      const temp = b;
      b = a % b;
      a = temp;
    }
    
    return a;
  }
  
  function lcm(a, b) {
    return Math.abs(a * b) / gcd(a, b);
  }
  
  // Range generation
  function range(start, end, step = 1) {
    const result = [];
    
    if (step > 0) {
      for (let i = start; i <= end; i += step) {
        result.push(i);
      }
    } else if (step < 0) {
      for (let i = start; i >= end; i += step) {
        result.push(i);
      }
    }
    
    return result;
  }
  
  function linspace(start, end, num = 50) {
    if (num <= 0) return [];
    if (num === 1) return [start];
    
    const step = (end - start) / (num - 1);
    return range(0, num - 1).map(i => start + i * step);
  }
  
  // Statistical utilities
  function sum(arr) {
    return arr.reduce((a, b) => a + b, 0);
  }
  
  function mean(arr) {
    return sum(arr) / arr.length;
  }
  
  function variance(arr, sample = true) {
    const m = mean(arr);
    const sumSquares = arr.reduce((sum, x) => sum + Math.pow(x - m, 2), 0);
    return sumSquares / (sample ? arr.length - 1 : arr.length);
  }
  
  function standardDeviation(arr, sample = true) {
    return Math.sqrt(variance(arr, sample));
  }
  
  // Complex number utilities
  class Complex {
    constructor(real, imag = 0) {
      this.real = real;
      this.imag = imag;
    }
    
    add(other) {
      return new Complex(
        this.real + other.real,
        this.imag + other.imag
      );
    }
    
    multiply(other) {
      return new Complex(
        this.real * other.real - this.imag * other.imag,
        this.real * other.imag + this.imag * other.real
      );
    }
    
    abs() {
      return Math.sqrt(this.real ** 2 + this.imag ** 2);
    }
    
    toString() {
      if (this.imag === 0) return `${this.real}`;
      if (this.real === 0) return `${this.imag}i`;
      const sign = this.imag > 0 ? '+' : '-';
      return `${this.real} ${sign} ${Math.abs(this.imag)}i`;
    }
  }
  
  // Performance utilities
  function memoize(fn) {
    const cache = new Map();
    
    return function(...args) {
      const key = JSON.stringify(args);
      
      if (cache.has(key)) {
        return cache.get(key);
      }
      
      const result = fn.apply(this, args);
      cache.set(key, result);
      
      return result;
    };
  }
  
  function debounce(fn, delay) {
    let timeoutId;
    
    return function(...args) {
      clearTimeout(timeoutId);
      
      timeoutId = setTimeout(() => {
        fn.apply(this, args);
      }, delay);
    };
  }
  
  // Timing utilities
  function measureTime(fn, label = 'Operation') {
    const start = process.hrtime.bigint();
    const result = fn();
    const end = process.hrtime.bigint();
    
    const duration = Number(end - start) / 1e6; // Convert to milliseconds
    
    return {
      result,
      duration,
      label
    };
  }
  
  async function measureTimeAsync(fn, label = 'Operation') {
    const start = process.hrtime.bigint();
    const result = await fn();
    const end = process.hrtime.bigint();
    
    const duration = Number(end - start) / 1e6; // Convert to milliseconds
    
    return {
      result,
      duration,
      label
    };
  }
  
  // File utilities
  function generateFilename(prefix, extension = 'txt') {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    return `${prefix}_${timestamp}.${extension}`;
  }
  
  // Comparison utilities
  function arrayEquals(a, b, tolerance = 1e-10) {
    if (a.length !== b.length) return false;
    
    for (let i = 0; i < a.length; i++) {
      if (Array.isArray(a[i]) && Array.isArray(b[i])) {
        if (!arrayEquals(a[i], b[i], tolerance)) return false;
      } else if (Math.abs(a[i] - b[i]) > tolerance) {
        return false;
      }
    }
    
    return true;
  }
  
  function isClose(a, b, tolerance = 1e-10) {
    return Math.abs(a - b) < tolerance;
  }
  
  // Interpolation
  function linearInterpolate(x, xData, yData) {
    if (xData.length !== yData.length) {
      throw new Error('xData and yData must have same length');
    }
    
    // Find surrounding points
    let i = 0;
    while (i < xData.length - 1 && x > xData[i + 1]) {
      i++;
    }
    
    if (i === xData.length - 1) {
      return yData[yData.length - 1];
    }
    
    // Linear interpolation
    const x0 = xData[i];
    const x1 = xData[i + 1];
    const y0 = yData[i];
    const y1 = yData[i + 1];
    
    return y0 + (y1 - y0) * (x - x0) / (x1 - x0);
  }
  
  // Export all utilities
  module.exports = {
    // Math utilities
    isNumeric,
    roundTo,
    formatNumber,
    factorial,
    combinations,
    gcd,
    lcm,
    
    // Array utilities
    flatten,
    reshape,
    transpose,
    dotProduct,
    range,
    linspace,
    
    // String utilities
    parseNumberList,
    formatMatrix,
    
    // Type checking
    isMatrix,
    isVector,
    isSquareMatrix,
    
    // Statistical utilities
    sum,
    mean,
    variance,
    standardDeviation,
    
    // Complex numbers
    Complex,
    
    // Performance utilities
    memoize,
    debounce,
    measureTime,
    measureTimeAsync,
    
    // File utilities
    generateFilename,
    
    // Comparison utilities
    arrayEquals,
    isClose,
    
    // Interpolation
    linearInterpolate
  };