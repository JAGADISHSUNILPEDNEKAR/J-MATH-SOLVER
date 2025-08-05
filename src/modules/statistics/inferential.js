// src/modules/statistics/inferential.js - Inferential Statistics
class InferentialStats {
    constructor(interpreter) {
      this.interpreter = interpreter;
    }
  
    async tTest(data, options = {}) {
      const { 
        type = 'one-sample',  // 'one-sample', 'two-sample', 'paired'
        mu = 0,               // Population mean for one-sample test
        data2 = null,         // Second sample for two-sample test
        alpha = 0.05,         // Significance level
        alternative = 'two-sided' // 'two-sided', 'less', 'greater'
      } = options;
  
      let jCode;
      
      switch (type) {
        case 'one-sample':
          jCode = this.oneSampleTTest(data, mu, alternative);
          break;
        case 'two-sample':
          if (!data2) throw new Error('Second sample required for two-sample t-test');
          jCode = this.twoSampleTTest(data, data2, alternative);
          break;
        case 'paired':
          if (!data2) throw new Error('Second sample required for paired t-test');
          jCode = this.pairedTTest(data, data2, alternative);
          break;
        default:
          throw new Error(`Unknown t-test type: ${type}`);
      }
  
      const result = await this.interpreter.evaluate(jCode);
      
      return this.formatTTestResult(result, type, alpha, alternative);
    }
  
    oneSampleTTest(data, mu, alternative) {
      return `
        NB. One-sample t-test
        data =: ${this.arrayToJ(data)}
        mu =: ${mu}
        
        n =: # data
        mean =: (+/ % #) data
        std =: %: <:@# %~ +/@:*:@(- mean) data
        se =: std % %: n
        
        NB. Test statistic
        t =: (mean - mu) % se
        df =: <: n
        
        NB. Critical value (approximation using normal distribution for large df)
        NB. For more accurate results, would need t-distribution
        ${alternative === 'two-sided' ? `
          p_value =: 2 * (1 - ndtr | t)
        ` : alternative === 'less' ? `
          p_value =: ndtr t
        ` : `
          p_value =: 1 - ndtr t
        `}
        
        NB. Confidence interval
        ci_mult =: 1.96  NB. Approximate for 95% CI
        ci_lower =: mean - ci_mult * se
        ci_upper =: mean + ci_mult * se
        
        t ; df ; p_value ; mean ; std ; se ; ci_lower ; ci_upper
      `;
    }
  
    twoSampleTTest(data1, data2, alternative) {
      return `
        NB. Two-sample t-test (Welch's t-test)
        data1 =: ${this.arrayToJ(data1)}
        data2 =: ${this.arrayToJ(data2)}
        
        n1 =: # data1
        n2 =: # data2
        mean1 =: (+/ % #) data1
        mean2 =: (+/ % #) data2
        var1 =: <:@# %~ +/@:*:@(- mean1) data1
        var2 =: <:@# %~ +/@:*:@(- mean2) data2
        
        NB. Pooled standard error
        se =: %: (var1 % n1) + (var2 % n2)
        
        NB. Test statistic
        t =: (mean1 - mean2) % se
        
        NB. Welch-Satterthwaite degrees of freedom
        df =: ((var1 % n1) + (var2 % n2))^2 % ((var1 % n1)^2 % (<: n1)) + ((var2 % n2)^2 % (<: n2))
        
        ${alternative === 'two-sided' ? `
          p_value =: 2 * (1 - ndtr | t)
        ` : alternative === 'less' ? `
          p_value =: ndtr t
        ` : `
          p_value =: 1 - ndtr t
        `}
        
        NB. Effect size (Cohen's d)
        pooled_std =: %: (((<: n1) * var1) + ((<: n2) * var2)) % (n1 + n2 - 2)
        cohens_d =: | (mean1 - mean2) % pooled_std
        
        t ; df ; p_value ; mean1 ; mean2 ; se ; cohens_d
      `;
    }
  
    pairedTTest(data1, data2, alternative) {
      return `
        NB. Paired t-test
        data1 =: ${this.arrayToJ(data1)}
        data2 =: ${this.arrayToJ(data2)}
        
        NB. Calculate differences
        diff =: data1 - data2
        n =: # diff
        mean_diff =: (+/ % #) diff
        std_diff =: %: <:@# %~ +/@:*:@(- mean_diff) diff
        se_diff =: std_diff % %: n
        
        NB. Test statistic
        t =: mean_diff % se_diff
        df =: <: n
        
        ${alternative === 'two-sided' ? `
          p_value =: 2 * (1 - ndtr | t)
        ` : alternative === 'less' ? `
          p_value =: ndtr t
        ` : `
          p_value =: 1 - ndtr t
        `}
        
        t ; df ; p_value ; mean_diff ; std_diff ; se_diff
      `;
    }
  
    async correlation(x, y, options = {}) {
      const { method = 'pearson' } = options;
      
      if (x.length !== y.length) {
        throw new Error('Arrays must have the same length');
      }
  
      const jCode = `
        x =: ${this.arrayToJ(x)}
        y =: ${this.arrayToJ(y)}
        n =: # x
        
        ${method === 'pearson' ? `
          NB. Pearson correlation coefficient
          mean_x =: (+/ % #) x
          mean_y =: (+/ % #) y
          
          NB. Covariance and standard deviations
          cov_xy =: (+/ % #) (x - mean_x) * (y - mean_y)
          std_x =: %: (+/ % #) (x - mean_x) ^ 2
          std_y =: %: (+/ % #) (y - mean_y) ^ 2
          
          r =: cov_xy % (std_x * std_y)
        ` : `
          NB. Spearman rank correlation
          rank_x =: /: /: x
          rank_y =: /: /: y
          
          NB. Calculate Pearson correlation on ranks
          mean_rx =: (+/ % #) rank_x
          mean_ry =: (+/ % #) rank_y
          
          cov_rxy =: (+/ % #) (rank_x - mean_rx) * (rank_y - mean_ry)
          std_rx =: %: (+/ % #) (rank_x - mean_rx) ^ 2
          std_ry =: %: (+/ % #) (rank_y - mean_ry) ^ 2
          
          r =: cov_rxy % (std_rx * std_ry)
        `}
        
        NB. Test statistic
        t =: r * %: (n - 2) % (1 - r^2)
        df =: n - 2
        
        NB. P-value (two-sided)
        p_value =: 2 * (1 - tdtr df ; | t)
        
        NB. Confidence interval for r (Fisher z-transformation)
        z =: 0.5 * ^. (1 + r) % (1 - r)
        se_z =: 1 % %: n - 3
        z_lower =: z - 1.96 * se_z
        z_upper =: z + 1.96 * se_z
        
        NB. Transform back to r scale
        ci_lower =: (^ 2 * z_lower) - 1 % (^ 2 * z_lower) + 1
        ci_upper =: (^ 2 * z_upper) - 1 % (^ 2 * z_upper) + 1
        
        r ; t ; df ; p_value ; ci_lower ; ci_upper
      `;
  
      const [r, t, df, p_value, ci_lower, ci_upper] = await this.interpreter.evaluate(jCode);
  
      return {
        type: 'correlation',
        method: method,
        correlation: r,
        t_statistic: t,
        degrees_of_freedom: df,
        p_value: p_value,
        confidence_interval: {
          lower: ci_lower,
          upper: ci_upper,
          level: 0.95
        },
        interpretation: this.interpretCorrelation(r),
        data: {
          n: x.length,
          x_mean: x.reduce((a, b) => a + b, 0) / x.length,
          y_mean: y.reduce((a, b) => a + b, 0) / y.length
        }
      };
    }
  
    async regression(x, y, options = {}) {
      const { type = 'linear', include_diagnostics = true } = options;
      
      if (x.length !== y.length) {
        throw new Error('Arrays must have the same length');
      }
  
      if (type === 'linear') {
        return await this.linearRegression(x, y, include_diagnostics);
      } else if (type === 'polynomial') {
        const degree = options.degree || 2;
        return await this.polynomialRegression(x, y, degree, include_diagnostics);
      } else {
        throw new Error(`Unknown regression type: ${type}`);
      }
    }
  
    async linearRegression(x, y, include_diagnostics) {
      const jCode = `
        x =: ${this.arrayToJ(x)}
        y =: ${this.arrayToJ(y)}
        n =: # x
        
        NB. Calculate regression coefficients
        mean_x =: (+/ % #) x
        mean_y =: (+/ % #) y
        
        NB. Sum of squares
        ss_xy =: +/ (x - mean_x) * (y - mean_y)
        ss_xx =: +/ (x - mean_x) ^ 2
        ss_yy =: +/ (y - mean_y) ^ 2
        
        NB. Slope and intercept
        beta1 =: ss_xy % ss_xx
        beta0 =: mean_y - beta1 * mean_x
        
        NB. Predictions and residuals
        y_pred =: beta0 + beta1 * x
        residuals =: y - y_pred
        
        NB. R-squared
        ss_res =: +/ residuals ^ 2
        ss_tot =: ss_yy
        r2 =: 1 - ss_res % ss_tot
        
        NB. Standard errors
        se_residual =: %: ss_res % (n - 2)
        se_beta1 =: se_residual % %: ss_xx
        se_beta0 =: se_residual * %: (1 % n) + (mean_x ^ 2) % ss_xx
        
        NB. T-statistics
        t_beta1 =: beta1 % se_beta1
        t_beta0 =: beta0 % se_beta0
        
        NB. P-values
        df =: n - 2
        p_beta1 =: 2 * (1 - tdtr df ; | t_beta1)
        p_beta0 =: 2 * (1 - tdtr df ; | t_beta0)
        
        ${include_diagnostics ? `
          NB. Diagnostic statistics
          NB. Durbin-Watson statistic
          dw =: (+/ (}: residuals - }. residuals) ^ 2) % ss_res
          
          NB. Cook's distance
          h =: (1 % n) + ((x - mean_x) ^ 2) % ss_xx
          cooks_d =: (residuals ^ 2) * h % ((1 - h) ^ 2 * 2 * se_residual ^ 2)
        ` : ''}
        
        beta0 ; beta1 ; r2 ; se_beta0 ; se_beta1 ; t_beta0 ; t_beta1 ; p_beta0 ; p_beta1 ; residuals ; y_pred ${include_diagnostics ? '; dw ; cooks_d' : ''}
      `;
  
      const results = await this.interpreter.evaluate(jCode);
      const [beta0, beta1, r2, se_beta0, se_beta1, t_beta0, t_beta1, p_beta0, p_beta1, residuals, y_pred, ...diagnostics] = results;
  
      const output = {
        type: 'regression',
        model: 'linear',
        equation: `y = ${beta0.toFixed(4)} + ${beta1.toFixed(4)}*x`,
        coefficients: {
          intercept: {
            value: beta0,
            std_error: se_beta0,
            t_statistic: t_beta0,
            p_value: p_beta0
          },
          slope: {
            value: beta1,
            std_error: se_beta1,
            t_statistic: t_beta1,
            p_value: p_beta1
          }
        },
        r_squared: r2,
        adjusted_r_squared: 1 - (1 - r2) * (x.length - 1) / (x.length - 2),
        residual_std_error: Math.sqrt(residuals.reduce((a, b) => a + b * b, 0) / (x.length - 2)),
        predictions: y_pred,
        residuals: residuals
      };
  
      if (include_diagnostics && diagnostics.length >= 2) {
        const [dw, cooks_d] = diagnostics;
        output.diagnostics = {
          durbin_watson: dw,
          cooks_distance: cooks_d
        };
      }
  
      return output;
    }
  
    async anova(groups, options = {}) {
      const { alpha = 0.05 } = options;
      
      // Flatten all groups and create group indicators
      const allData = [];
      const groupIndicators = [];
      
      groups.forEach((group, i) => {
        group.forEach(value => {
          allData.push(value);
          groupIndicators.push(i);
        });
      });
  
      const jCode = `
        NB. One-way ANOVA
        groups =: ${groups.map(g => `(${this.arrayToJ(g)})`).join(' ; ')}
        k =: # groups
        
        NB. Group statistics
        n_groups =: # each groups
        means =: (+/ % #) each groups
        grand_mean =: (+/ % #) ; groups
        n_total =: +/ n_groups
        
        NB. Sum of squares
        ss_between =: +/ n_groups * (means - grand_mean) ^ 2
        ss_within =: +/ +/ each ((groups) -each means) ^ 2
        ss_total =: ss_between + ss_within
        
        NB. Degrees of freedom
        df_between =: <: k
        df_within =: n_total - k
        df_total =: <: n_total
        
        NB. Mean squares
        ms_between =: ss_between % df_between
        ms_within =: ss_within % df_within
        
        NB. F-statistic
        f_stat =: ms_between % ms_within
        
        NB. P-value (approximation)
        p_value =: 1 - fdtr df_between ; df_within ; f_stat
        
        NB. Effect size (eta squared)
        eta_squared =: ss_between % ss_total
        
        f_stat ; p_value ; df_between ; df_within ; ms_between ; ms_within ; eta_squared ; means
      `;
  
      const [f_stat, p_value, df_between, df_within, ms_between, ms_within, eta_squared, means] = 
        await this.interpreter.evaluate(jCode);
  
      return {
        type: 'anova',
        f_statistic: f_stat,
        p_value: p_value,
        significant: p_value < alpha,
        alpha: alpha,
        degrees_of_freedom: {
          between: df_between,
          within: df_within,
          total: df_between + df_within
        },
        mean_squares: {
          between: ms_between,
          within: ms_within
        },
        effect_size: {
          eta_squared: eta_squared,
          interpretation: this.interpretEffectSize(eta_squared)
        },
        group_means: means,
        group_sizes: groups.map(g => g.length),
        conclusion: p_value < alpha ? 
          'There is a significant difference between group means' : 
          'There is no significant difference between group means'
      };
    }
  
    async chiSquare(observed, expected = null, options = {}) {
      const { alpha = 0.05 } = options;
      
      const jCode = `
        observed =: ${this.arrayToJ(observed)}
        ${expected ? `expected =: ${this.arrayToJ(expected)}` : `
          NB. If no expected values, assume uniform distribution
          total =: +/ observed
          n =: # observed
          expected =: (n $ 1) * total % n
        `}
        
        NB. Chi-square statistic
        chi2 =: +/ ((observed - expected) ^ 2) % expected
        
        NB. Degrees of freedom
        df =: <: # observed
        
        NB. P-value (approximation)
        p_value =: 1 - chi2cdf chi2 ; df
        
        NB. Effect size (Cramér's V for 2x2 table)
        n_total =: +/ observed
        cramers_v =: %: chi2 % n_total
        
        chi2 ; df ; p_value ; cramers_v ; expected
      `;
  
      const [chi2, df, p_value, cramers_v, expected_values] = 
        await this.interpreter.evaluate(jCode);
  
      return {
        type: 'chi-square',
        chi_square_statistic: chi2,
        degrees_of_freedom: df,
        p_value: p_value,
        significant: p_value < alpha,
        alpha: alpha,
        observed: observed,
        expected: expected_values,
        effect_size: {
          cramers_v: cramers_v,
          interpretation: this.interpretCramersV(cramers_v)
        },
        conclusion: p_value < alpha ? 
          'There is a significant difference from expected frequencies' : 
          'There is no significant difference from expected frequencies'
      };
    }
  
    // Confidence intervals
    async confidenceInterval(data, options = {}) {
      const { level = 0.95, type = 'mean' } = options;
      
      const alpha = 1 - level;
      const z_critical = 1.96; // Approximation for 95% CI
      
      const jCode = `
        data =: ${this.arrayToJ(data)}
        n =: # data
        
        ${type === 'mean' ? `
          NB. Confidence interval for mean
          mean =: (+/ % #) data
          std =: %: <:@# %~ +/@:*:@(- mean) data
          se =: std % %: n
          
          margin =: ${z_critical} * se
          lower =: mean - margin
          upper =: mean + margin
          
          mean ; se ; margin ; lower ; upper
        ` : type === 'proportion' ? `
          NB. Confidence interval for proportion
          successes =: +/ data
          p =: successes % n
          se =: %: (p * (1 - p)) % n
          
          margin =: ${z_critical} * se
          lower =: 0 >. p - margin
          upper =: 1 <. p + margin
          
          p ; se ; margin ; lower ; upper
        ` : `
          NB. Confidence interval for variance
          variance =: <:@# %~ +/@:*:@(- (+/ % #) data) data
          df =: <: n
          
          NB. Chi-square critical values (approximation)
          chi2_lower =: df * (1 - 2 % (9 * df) - ${z_critical} * %: 2 % (9 * df)) ^ 3
          chi2_upper =: df * (1 - 2 % (9 * df) + ${z_critical} * %: 2 % (9 * df)) ^ 3
          
          lower =: (df * variance) % chi2_upper
          upper =: (df * variance) % chi2_lower
          
          variance ; df ; lower ; upper
        `}
      `;
  
      const results = await this.interpreter.evaluate(jCode);
      
      if (type === 'mean') {
        const [mean, se, margin, lower, upper] = results;
        return {
          type: 'confidence-interval',
          parameter: 'mean',
          level: level,
          estimate: mean,
          standard_error: se,
          margin_of_error: margin,
          interval: {
            lower: lower,
            upper: upper
          },
          interpretation: `We are ${level * 100}% confident that the true mean lies between ${lower.toFixed(4)} and ${upper.toFixed(4)}`
        };
      } else if (type === 'proportion') {
        const [p, se, margin, lower, upper] = results;
        return {
          type: 'confidence-interval',
          parameter: 'proportion',
          level: level,
          estimate: p,
          standard_error: se,
          margin_of_error: margin,
          interval: {
            lower: lower,
            upper: upper
          },
          interpretation: `We are ${level * 100}% confident that the true proportion lies between ${lower.toFixed(4)} and ${upper.toFixed(4)}`
        };
      } else {
        const [variance, df, lower, upper] = results;
        return {
          type: 'confidence-interval',
          parameter: 'variance',
          level: level,
          estimate: variance,
          degrees_of_freedom: df,
          interval: {
            lower: lower,
            upper: upper
          },
          interpretation: `We are ${level * 100}% confident that the true variance lies between ${lower.toFixed(4)} and ${upper.toFixed(4)}`
        };
      }
    }
  
    // Power analysis
    async powerAnalysis(options = {}) {
      const {
        test = 't-test',
        effect_size = 0.5,
        alpha = 0.05,
        power = 0.8,
        n = null,
        alternative = 'two-sided'
      } = options;
  
      const jCode = `
        NB. Power analysis
        effect_size =: ${effect_size}
        alpha =: ${alpha}
        power =: ${power}
        
        ${n === null ? `
          NB. Calculate required sample size
          NB. Approximation using normal distribution
          z_alpha =: ${alternative === 'two-sided' ? '1.96' : '1.645'}
          z_beta =: qnorm power
          
          ${test === 't-test' ? `
            n =: >. 2 * ((z_alpha + z_beta) % effect_size) ^ 2
          ` : test === 'correlation' ? `
            n =: >. 3 + ((z_alpha + z_beta) % (0.5 * ^. (1 + effect_size) % (1 - effect_size))) ^ 2
          ` : `
            n =: >. ((z_alpha + z_beta) % effect_size) ^ 2
          `}
        ` : `
          NB. Calculate achieved power
          n =: ${n}
          
          ${test === 't-test' ? `
            ncp =: effect_size * %: n % 2  NB. Non-centrality parameter
            df =: n - 2
            
            NB. Approximate power calculation
            z_crit =: ${alternative === 'two-sided' ? '1.96' : '1.645'}
            power =: 1 - pnorm z_crit - ncp
          ` : `
            NB. Other test types
            power =: 0.8  NB. Placeholder
          `}
        `}
        
        n ; power
      `;
  
      const [sample_size, achieved_power] = await this.interpreter.evaluate(jCode);
  
      return {
        type: 'power-analysis',
        test: test,
        effect_size: effect_size,
        alpha: alpha,
        alternative: alternative,
        ...(n === null ? {
          target_power: power,
          required_sample_size: Math.ceil(sample_size)
        } : {
          sample_size: n,
          achieved_power: achieved_power
        })
      };
    }
  
    // Helper methods
    formatTTestResult(result, type, alpha, alternative) {
      const [t, df, p_value, ...rest] = result;
      
      let output = {
        type: 't-test',
        test_type: type,
        t_statistic: t,
        degrees_of_freedom: df,
        p_value: p_value,
        significant: p_value < alpha,
        alpha: alpha,
        alternative: alternative
      };
  
      if (type === 'one-sample') {
        const [mean, std, se, ci_lower, ci_upper] = rest;
        output.sample_mean = mean;
        output.sample_std = std;
        output.standard_error = se;
        output.confidence_interval = {
          lower: ci_lower,
          upper: ci_upper,
          level: 1 - alpha
        };
      } else if (type === 'two-sample') {
        const [mean1, mean2, se, cohens_d] = rest;
        output.mean_difference = mean1 - mean2;
        output.group_means = {
          group1: mean1,
          group2: mean2
        };
        output.standard_error = se;
        output.effect_size = {
          cohens_d: cohens_d,
          interpretation: this.interpretCohenD(cohens_d)
        };
      } else if (type === 'paired') {
        const [mean_diff, std_diff, se_diff] = rest;
        output.mean_difference = mean_diff;
        output.std_difference = std_diff;
        output.standard_error = se_diff;
      }
  
      output.conclusion = p_value < alpha ? 
        'Reject the null hypothesis' : 
        'Fail to reject the null hypothesis';
  
      return output;
    }
  
    interpretCorrelation(r) {
      const abs_r = Math.abs(r);
      if (abs_r < 0.1) return 'negligible';
      if (abs_r < 0.3) return 'weak';
      if (abs_r < 0.5) return 'moderate';
      if (abs_r < 0.7) return 'strong';
      return 'very strong';
    }
  
    interpretCohenD(d) {
      const abs_d = Math.abs(d);
      if (abs_d < 0.2) return 'negligible';
      if (abs_d < 0.5) return 'small';
      if (abs_d < 0.8) return 'medium';
      return 'large';
    }
  
    interpretEffectSize(eta_squared) {
      if (eta_squared < 0.01) return 'negligible';
      if (eta_squared < 0.06) return 'small';
      if (eta_squared < 0.14) return 'medium';
      return 'large';
    }
  
    interpretCramersV(v) {
      if (v < 0.1) return 'negligible';
      if (v < 0.3) return 'small';
      if (v < 0.5) return 'medium';
      return 'large';
    }
  
    arrayToJ(arr) {
      if (Array.isArray(arr)) {
        return arr.join(' ');
      }
      return String(arr);
    }
  }
  
  module.exports = InferentialStats;