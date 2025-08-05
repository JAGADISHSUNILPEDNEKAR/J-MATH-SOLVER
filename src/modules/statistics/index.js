// src/modules/statistics/index.js - Statistics Module
const DescriptiveStats = require('./descriptive');
const InferentialStats = require('./inferential');
const DataIO = require('./data-io');

class StatisticsModule {
  constructor(interpreter) {
    this.interpreter = interpreter;
    this.descriptive = new DescriptiveStats(interpreter);
    this.inferential = new InferentialStats(interpreter);
    this.dataIO = new DataIO();
  }

  async compute(expression, options = {}) {
    try {
      // Parse the expression to determine operation
      const { operation, data } = await this.parseStatExpression(expression);
      
      switch (operation) {
        // Descriptive statistics
        case 'mean':
        case 'average':
          return await this.descriptive.mean(data);
        
        case 'median':
          return await this.descriptive.median(data);
        
        case 'mode':
          return await this.descriptive.mode(data);
        
        case 'variance':
        case 'var':
          return await this.descriptive.variance(data, options);
        
        case 'stddev':
        case 'std':
          return await this.descriptive.standardDeviation(data, options);
        
        case 'summary':
        case 'describe':
          return await this.descriptive.summary(data);
        
        case 'quartiles':
          return await this.descriptive.quartiles(data);
        
        case 'percentile':
          return await this.descriptive.percentile(data, options.p || 50);
        
        // Inferential statistics
        case 'ttest':
          return await this.inferential.tTest(data, options);
        
        case 'correlation':
        case 'corr':
          return await this.inferential.correlation(data.x, data.y, options);
        
        case 'regression':
        case 'regress':
          return await this.inferential.regression(data.x, data.y, options);
        
        case 'anova':
          return await this.inferential.anova(data, options);
        
        case 'chisquare':
        case 'chi2':
          return await this.inferential.chiSquare(data, options);
        
        // Data operations
        case 'histogram':
          return await this.histogram(data, options);
        
        case 'frequency':
          return await this.frequency(data);
        
        case 'zscore':
          return await this.zScore(data);
        
        case 'normalize':
          return await this.normalize(data, options);
        
        default:
          // Try to evaluate as J expression
          return await this.interpreter.evaluate(expression);
      }
    } catch (error) {
      throw new Error(`Statistics error: ${error.message}`);
    }
  }

  async parseStatExpression(expression) {
    // Extract operation and data from expression
    const match = expression.match(/^(\w+)\s*(.*)$/);
    
    if (!match) {
      throw new Error('Invalid statistics expression');
    }
    
    const operation = match[1].toLowerCase();
    const dataExpr = match[2];
    
    // Parse data
    let data;
    if (dataExpr.startsWith('[')) {
      // Array notation
      data = JSON.parse(dataExpr);
    } else if (dataExpr.includes('loadCSV')) {
      // Load from CSV
      const fileMatch = dataExpr.match(/loadCSV\s*['"](.+)['"]/);
      if (fileMatch) {
        data = await this.dataIO.loadCSV(fileMatch[1]);
      }
    } else if (dataExpr.includes(',')) {
      // Comma-separated values
      data = dataExpr.split(',').map(v => parseFloat(v.trim()));
    } else {
      // Space-separated values
      data = dataExpr.trim().split(/\s+/).map(v => parseFloat(v));
    }
    
    // Handle paired data for correlation/regression
    if (operation === 'correlation' || operation === 'regression') {
      if (Array.isArray(data[0])) {
        return {
          operation,
          data: { x: data[0], y: data[1] }
        };
      }
      // Assume alternating x,y values
      const x = [], y = [];
      for (let i = 0; i < data.length; i += 2) {
        x.push(data[i]);
        y.push(data[i + 1]);
      }
      return {
        operation,
        data: { x, y }
      };
    }
    
    return { operation, data };
  }

  async histogram(data, options = {}) {
    const { bins = 10, width = null } = options;
    
    const jCode = `
      NB. Create histogram
      data =: ${this.arrayToJ(data)}
      
      NB. Determine bin edges
      min =: <./ data
      max =: >./ data
      
      ${width ? `
        width =: ${width}
        nbins =: >. (max - min) % width
        edges =: min + width * i. >: nbins
      ` : `
        nbins =: ${bins}
        width =: (max - min) % nbins
        edges =: min + width * i. >: nbins
      `}
      
      NB. Count frequencies
      hist =: (edges histogram data)
      
      NB. Calculate bin centers
      centers =: (}: edges) + width % 2
      
      (edges ; centers ; hist ; width)
    `;
    
    const [edges, centers, frequencies, binWidth] = await this.interpreter.evaluate(jCode);
    
    return {
      type: 'histogram',
      edges: edges,
      centers: centers,
      frequencies: frequencies,
      binWidth: binWidth,
      data: {
        min: Math.min(...data),
        max: Math.max(...data),
        count: data.length
      }
    };
  }

  async frequency(data) {
    const jCode = `
      NB. Frequency table
      data =: ${this.arrayToJ(data)}
      
      NB. Unique values and their frequencies
      unique =: ~. data
      freqs =: +/"1 = unique ,. data
      
      NB. Sort by frequency (descending)
      order =: \: freqs
      
      (order { unique) ; (order { freqs)
    `;
    
    const [values, frequencies] = await this.interpreter.evaluate(jCode);
    
    const table = {};
    values.forEach((val, i) => {
      table[val] = frequencies[i];
    });
    
    return {
      type: 'frequency-table',
      table: table,
      values: values,
      frequencies: frequencies,
      mode: values[0], // Most frequent value
      total: data.length
    };
  }

  async zScore(data) {
    const jCode = `
      NB. Calculate z-scores
      data =: ${this.arrayToJ(data)}
      
      mean =: (+/ % #) data
      std =: %: <:@# %~ +/@:*:@(- mean) data
      
      NB. Z-scores
      zscores =: (data - mean) % std
      
      (zscores ; mean ; std)
    `;
    
    const [zScores, mean, std] = await this.interpreter.evaluate(jCode);
    
    return {
      type: 'z-scores',
      zScores: zScores,
      original: data,
      mean: mean,
      stdDev: std,
      outliers: zScores.map((z, i) => ({
        index: i,
        value: data[i],
        zScore: z,
        isOutlier: Math.abs(z) > 3
      })).filter(item => item.isOutlier)
    };
  }

  async normalize(data, options = {}) {
    const { method = 'minmax', feature_range = [0, 1] } = options;
    
    const jCode = `
      NB. Normalize data
      data =: ${this.arrayToJ(data)}
      
      ${method === 'minmax' ? `
        NB. Min-max normalization
        min =: <./ data
        max =: >./ data
        range =: max - min
        
        if. range = 0 do.
          normalized =: (# data) $ 0.5
        else.
          normalized =: (data - min) % range
          NB. Scale to feature range
          a =: ${feature_range[0]}
          b =: ${feature_range[1]}
          normalized =: a + normalized * (b - a)
        end.
      ` : `
        NB. Z-score normalization
        mean =: (+/ % #) data
        std =: %: <:@# %~ +/@:*:@(- mean) data
        
        if. std = 0 do.
          normalized =: (# data) $ 0
        else.
          normalized =: (data - mean) % std
        end.
      `}
      
      normalized
    `;
    
    const normalized = await this.interpreter.evaluate(jCode);
    
    return {
      type: 'normalization',
      method: method,
      original: data,
      normalized: normalized,
      parameters: method === 'minmax' ? {
        min: Math.min(...data),
        max: Math.max(...data),
        feature_range: feature_range
      } : {
        mean: await this.descriptive.mean(data),
        stdDev: await this.descriptive.standardDeviation(data)
      }
    };
  }

  // Distribution functions
  async distribution(type, parameters, options = {}) {
    switch (type.toLowerCase()) {
      case 'normal':
      case 'gaussian':
        return await this.normalDistribution(parameters, options);
      
      case 'binomial':
        return await this.binomialDistribution(parameters, options);
      
      case 'poisson':
        return await this.poissonDistribution(parameters, options);
      
      case 'exponential':
        return await this.exponentialDistribution(parameters, options);
      
      case 'uniform':
        return await this.uniformDistribution(parameters, options);
      
      default:
        throw new Error(`Unknown distribution: ${type}`);
    }
  }

  async normalDistribution(params, options = {}) {
    const { mean = 0, stdDev = 1 } = params;
    const { x = null, n = 1000 } = options;
    
    const jCode = `
      NB. Normal distribution
      mean =: ${mean}
      std =: ${stdDev}
      
      NB. PDF
      normal_pdf =: 3 : 0
        ((2p1 * std^2)^_0.5) * ^ _0.5 * ((y - mean) % std)^2
      )
      
      NB. CDF (using error function approximation)
      normal_cdf =: 3 : 0
        0.5 * >: erf (y - mean) % std * %: 2
      )
      
      ${x !== null ? `
        NB. Evaluate at specific points
        x =: ${this.arrayToJ(x)}
        pdf =: normal_pdf x
        cdf =: normal_cdf x
        (pdf ; cdf)
      ` : `
        NB. Generate random samples
        NB. Box-Muller transform
        u1 =: ? ${n} # 0
        u2 =: ? ${n} # 0
        z0 =: (%: _2 * ^. u1) * 2 o. 2p1 * u2
        samples =: mean + std * z0
        samples
      `}
    `;
    
    const result = await this.interpreter.evaluate(jCode);
    
    if (x !== null) {
      const [pdf, cdf] = result;
      return {
        type: 'normal-distribution',
        parameters: { mean, stdDev },
        x: x,
        pdf: pdf,
        cdf: cdf
      };
    } else {
      return {
        type: 'normal-distribution',
        parameters: { mean, stdDev },
        samples: result,
        sampleSize: n
      };
    }
  }

  async binomialDistribution(params, options = {}) {
    const { n, p } = params;
    const { k = null } = options;
    
    const jCode = `
      NB. Binomial distribution
      n =: ${n}
      p =: ${p}
      
      NB. PMF
      binomial_pmf =: 3 : 0
        (n ! y) * (p ^ y) * (1 - p) ^ (n - y)
      )
      
      NB. CDF
      binomial_cdf =: 3 : 0
        +/ binomial_pmf i. >: y
      )
      
      ${k !== null ? `
        NB. Evaluate at specific values
        k =: ${this.arrayToJ(k)}
        pmf =: binomial_pmf k
        cdf =: binomial_cdf k
        (pmf ; cdf)
      ` : `
        NB. Calculate for all possible values
        k =: i. >: n
        pmf =: binomial_pmf k
        (k ; pmf)
      `}
    `;
    
    const result = await this.interpreter.evaluate(jCode);
    
    if (k !== null) {
      const [pmf, cdf] = result;
      return {
        type: 'binomial-distribution',
        parameters: { n, p },
        k: k,
        pmf: pmf,
        cdf: cdf,
        mean: n * p,
        variance: n * p * (1 - p)
      };
    } else {
      const [values, pmf] = result;
      return {
        type: 'binomial-distribution',
        parameters: { n, p },
        values: values,
        pmf: pmf,
        mean: n * p,
        variance: n * p * (1 - p)
      };
    }
  }

  // Helper methods
  arrayToJ(arr) {
    if (Array.isArray(arr)) {
      return arr.join(' ');
    }
    return String(arr);
  }

  getAvailableFunctions() {
    return [
      // Descriptive
      'mean(data) - Calculate arithmetic mean',
      'median(data) - Calculate median value',
      'mode(data) - Find most frequent value(s)',
      'variance(data) - Calculate variance',
      'stddev(data) - Calculate standard deviation',
      'summary(data) - Generate summary statistics',
      'quartiles(data) - Calculate quartiles',
      'percentile(data, p) - Calculate percentile',
      
      // Inferential
      'ttest(data, [options]) - Perform t-test',
      'correlation(x, y) - Calculate correlation coefficient',
      'regression(x, y) - Perform linear regression',
      'anova(groups) - One-way ANOVA',
      'chisquare(observed, [expected]) - Chi-square test',
      
      // Data operations
      'histogram(data, [bins]) - Create histogram',
      'frequency(data) - Generate frequency table',
      'zscore(data) - Calculate z-scores',
      'normalize(data, [method]) - Normalize data',
      
      // Distributions
      'normal(mean, std) - Normal distribution',
      'binomial(n, p) - Binomial distribution',
      'poisson(lambda) - Poisson distribution',
      'exponential(rate) - Exponential distribution',
      'uniform(a, b) - Uniform distribution'
    ];
  }
}

module.exports = StatisticsModule;