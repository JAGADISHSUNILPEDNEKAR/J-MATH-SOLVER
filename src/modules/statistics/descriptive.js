// src/modules/statistics/descriptive.js - Descriptive Statistics
class DescriptiveStats {
    constructor(interpreter) {
      this.interpreter = interpreter;
    }
  
    async mean(data) {
      const jCode = `
        data =: ${this.arrayToJ(data)}
        mean =: +/ % #
        result =: mean data
        result
      `;
      
      const result = await this.interpreter.evaluate(jCode);
      
      return {
        type: 'statistics',
        operation: 'mean',
        value: result,
        data: {
          count: data.length,
          sum: data.reduce((a, b) => a + b, 0)
        }
      };
    }
  
    async median(data) {
      const jCode = `
        data =: ${this.arrayToJ(data)}
        median =: -:@# {:: /:~
        result =: median data
        result
      `;
      
      const result = await this.interpreter.evaluate(jCode);
      
      return {
        type: 'statistics',
        operation: 'median',
        value: result,
        data: {
          count: data.length,
          sorted: [...data].sort((a, b) => a - b)
        }
      };
    }
  
    async mode(data) {
      const jCode = `
        data =: ${this.arrayToJ(data)}
        mode =: (~. {~ [: (i. >./) [: +/"1 =)
        result =: mode data
        
        NB. Get frequencies for all modes
        unique =: ~. data
        freqs =: +/"1 = unique ,. data
        max_freq =: >./ freqs
        modes =: (freqs = max_freq) # unique
        
        modes ; max_freq
      `;
      
      const [modes, frequency] = await this.interpreter.evaluate(jCode);
      
      return {
        type: 'statistics',
        operation: 'mode',
        value: modes.length === 1 ? modes[0] : modes,
        modes: modes,
        frequency: frequency,
        data: {
          count: data.length,
          unique: [...new Set(data)].length
        }
      };
    }
  
    async variance(data, options = {}) {
      const { sample = true } = options;
      
      const jCode = `
        data =: ${this.arrayToJ(data)}
        mean =: +/ % #
        
        NB. Population or sample variance
        ${sample ? `
          variance =: <:@# %~ +/@:*:@(- mean)
        ` : `
          variance =: # %~ +/@:*:@(- mean)
        `}
        
        result =: variance data
        result
      `;
      
      const result = await this.interpreter.evaluate(jCode);
      
      return {
        type: 'statistics',
        operation: 'variance',
        value: result,
        sample: sample,
        data: {
          count: data.length,
          mean: await this.calculateMean(data)
        }
      };
    }
  
    async standardDeviation(data, options = {}) {
      const variance = await this.variance(data, options);
      const stdDev = Math.sqrt(variance.value);
      
      return {
        type: 'statistics',
        operation: 'stddev',
        value: stdDev,
        variance: variance.value,
        sample: variance.sample,
        data: variance.data
      };
    }
  
    async summary(data) {
      const jCode = `
        data =: ${this.arrayToJ(data)}
        
        NB. Summary statistics
        n =: # data
        mean =: (+/ % #) data
        
        NB. Sort data for percentiles
        sorted =: /:~ data
        
        NB. Quartiles
        q1 =: (<. 0.25 * <: n) {:: sorted
        median =: -:@# {:: sorted
        q3 =: (<. 0.75 * <: n) {:: sorted
        
        NB. Min and max
        min =: <./ data
        max =: >./ data
        
        NB. Variance and standard deviation
        variance =: <:@# %~ +/@:*:@(- mean) data
        stddev =: %: variance
        
        NB. Skewness
        m3 =: (+/ % #) (data - mean) ^ 3
        skewness =: m3 % stddev ^ 3
        
        NB. Kurtosis
        m4 =: (+/ % #) (data - mean) ^ 4
        kurtosis =: (m4 % stddev ^ 4) - 3
        
        n ; mean ; median ; stddev ; min ; q1 ; q3 ; max ; skewness ; kurtosis
      `;
      
      const [count, mean, median, stddev, min, q1, q3, max, skewness, kurtosis] = 
        await this.interpreter.evaluate(jCode);
      
      return {
        type: 'statistics',
        operation: 'summary',
        count: count,
        mean: mean,
        median: median,
        mode: await this.mode(data).then(r => r.value),
        variance: stddev ** 2,
        stddev: stddev,
        min: min,
        max: max,
        range: max - min,
        quartiles: {
          q1: q1,
          q2: median,
          q3: q3
        },
        iqr: q3 - q1,
        skewness: skewness,
        kurtosis: kurtosis
      };
    }
  
    async quartiles(data) {
      const jCode = `
        data =: ${this.arrayToJ(data)}
        sorted =: /:~ data
        n =: # data
        
        NB. Calculate quartiles
        q1_idx =: <. 0.25 * <: n
        q2_idx =: <. 0.5 * <: n
        q3_idx =: <. 0.75 * <: n
        
        q1 =: q1_idx {:: sorted
        q2 =: q2_idx {:: sorted
        q3 =: q3_idx {:: sorted
        
        NB. Interpolate if necessary
        if. 0 = 4 | n do.
          NB. Interpolate between values
          q1 =: -: (q1_idx {:: sorted) + (>: q1_idx) {:: sorted
          q3 =: -: (q3_idx {:: sorted) + (>: q3_idx) {:: sorted
        end.
        
        q1 ; q2 ; q3
      `;
      
      const [q1, q2, q3] = await this.interpreter.evaluate(jCode);
      
      return {
        type: 'statistics',
        operation: 'quartiles',
        quartiles: {
          q1: q1,
          q2: q2,
          q3: q3
        },
        iqr: q3 - q1,
        data: {
          count: data.length,
          min: Math.min(...data),
          max: Math.max(...data)
        }
      };
    }
  
    async percentile(data, p) {
      if (p < 0 || p > 100) {
        throw new Error('Percentile must be between 0 and 100');
      }
      
      const jCode = `
        data =: ${this.arrayToJ(data)}
        p =: ${p}
        
        sorted =: /:~ data
        n =: # data
        
        NB. Calculate percentile position
        pos =: p * (<: n) % 100
        lower =: <. pos
        upper =: >. pos
        
        NB. Interpolate if necessary
        if. lower = upper do.
          result =: lower {:: sorted
        else.
          fraction =: pos - lower
          result =: ((1 - fraction) * lower {:: sorted) + (fraction * upper {:: sorted)
        end.
        
        result
      `;
      
      const result = await this.interpreter.evaluate(jCode);
      
      return {
        type: 'statistics',
        operation: 'percentile',
        percentile: p,
        value: result,
        data: {
          count: data.length,
          min: Math.min(...data),
          max: Math.max(...data)
        }
      };
    }
  
    async covariance(x, y) {
      if (x.length !== y.length) {
        throw new Error('Arrays must have the same length');
      }
      
      const jCode = `
        x =: ${this.arrayToJ(x)}
        y =: ${this.arrayToJ(y)}
        
        NB. Calculate covariance
        mean_x =: (+/ % #) x
        mean_y =: (+/ % #) y
        
        cov =: (+/ % #) (x - mean_x) * (y - mean_y)
        
        cov
      `;
      
      const result = await this.interpreter.evaluate(jCode);
      
      return {
        type: 'statistics',
        operation: 'covariance',
        value: result,
        data: {
          n: x.length,
          mean_x: x.reduce((a, b) => a + b, 0) / x.length,
          mean_y: y.reduce((a, b) => a + b, 0) / y.length
        }
      };
    }
  
    async moments(data, options = {}) {
      const { order = 4, central = true } = options;
      
      const jCode = `
        data =: ${this.arrayToJ(data)}
        order =: ${order}
        
        ${central ? `
          NB. Central moments
          mean =: (+/ % #) data
          moments =: (i. >: order) (] (+/ % #)@:(] ^ [) (data - mean))"0 1 ]
        ` : `
          NB. Raw moments
          moments =: (i. >: order) (] (+/ % #)@:(] ^ [) data)"0 1 ]
        `}
        
        moments
      `;
      
      const moments = await this.interpreter.evaluate(jCode);
      
      return {
        type: 'statistics',
        operation: 'moments',
        central: central,
        moments: moments,
        order: order,
        data: {
          count: data.length,
          mean: central ? moments[0] : await this.calculateMean(data)
        }
      };
    }
  
    async outliers(data, options = {}) {
      const { method = 'iqr', threshold = 1.5 } = options;
      
      const jCode = `
        data =: ${this.arrayToJ(data)}
        
        ${method === 'iqr' ? `
          NB. IQR method
          sorted =: /:~ data
          n =: # data
          q1 =: (<. 0.25 * <: n) {:: sorted
          q3 =: (<. 0.75 * <: n) {:: sorted
          iqr =: q3 - q1
          
          lower_bound =: q1 - ${threshold} * iqr
          upper_bound =: q3 + ${threshold} * iqr
          
          outlier_mask =: (data < lower_bound) +. (data > upper_bound)
        ` : `
          NB. Z-score method
          mean =: (+/ % #) data
          stddev =: %: <:@# %~ +/@:*:@(- mean) data
          z_scores =: | (data - mean) % stddev
          
          outlier_mask =: z_scores > ${threshold}
        `}
        
        outlier_indices =: I. outlier_mask
        outlier_values =: outlier_indices { data
        
        (outlier_indices ; outlier_values ; lower_bound ; upper_bound)
      `;
      
      const [indices, values, lower, upper] = await this.interpreter.evaluate(jCode);
      
      return {
        type: 'statistics',
        operation: 'outliers',
        method: method,
        outliers: indices.map((idx, i) => ({
          index: idx,
          value: values[i]
        })),
        bounds: method === 'iqr' ? {
          lower: lower,
          upper: upper
        } : {
          threshold: threshold
        },
        data: {
          count: data.length,
          outlierCount: indices.length,
          outlierPercentage: (indices.length / data.length) * 100
        }
      };
    }
  
    // Helper methods
    arrayToJ(arr) {
      if (Array.isArray(arr)) {
        return arr.join(' ');
      }
      return String(arr);
    }
  
    async calculateMean(data) {
      return data.reduce((a, b) => a + b, 0) / data.length;
    }
  }
  
  module.exports = DescriptiveStats;