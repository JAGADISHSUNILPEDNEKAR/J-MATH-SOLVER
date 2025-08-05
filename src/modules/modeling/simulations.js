// src/modules/modeling/simulations.js - Mathematical Simulations
class Simulations {
    constructor(interpreter) {
      this.interpreter = interpreter;
    }
  
    async monteCarlo(model, options = {}) {
      const {
        samples = 10000,
        variables = {},
        seed = null
      } = options;
  
      const jCode = `
        NB. Monte Carlo simulation
        n =: ${samples}
        ${seed ? `9!:1 ${seed}` : ''}  NB. Set random seed if provided
        
        ${this.defineMonteCarloModel(model)}
        
        NB. Generate random samples for variables
        ${this.generateRandomVariables(variables)}
        
        NB. Run simulation
        results =: n $ 0
        for_i. i. n do.
          ${Object.keys(variables).map(v => `${v} =. i { ${v}_samples`).join('\n        ')}
          results =: (model '') i} results
        end.
        
        NB. Calculate statistics
        mean =: (+/ % #) results
        std =: %: <:@# %~ +/@:*:@(- mean) results
        min =: <./ results
        max =: >./ results
        
        NB. Percentiles
        sorted =: /:~ results
        p5 =: (<. 0.05 * <: n) {:: sorted
        p25 =: (<. 0.25 * <: n) {:: sorted
        p50 =: (<. 0.50 * <: n) {:: sorted
        p75 =: (<. 0.75 * <: n) {:: sorted
        p95 =: (<. 0.95 * <: n) {:: sorted
        
        results ; mean ; std ; min ; max ; p5 ; p25 ; p50 ; p75 ; p95
      `;
  
      const [results, mean, std, min, max, p5, p25, p50, p75, p95] = 
        await this.interpreter.evaluate(jCode);
  
      return {
        type: 'monte-carlo',
        samples: samples,
        results: results,
        statistics: {
          mean: mean,
          std: std,
          min: min,
          max: max,
          percentiles: {
            p5: p5,
            p25: p25,
            p50: p50,
            p75: p75,
            p95: p95
          }
        },
        confidence_interval_95: [mean - 1.96 * std / Math.sqrt(samples), 
                                mean + 1.96 * std / Math.sqrt(samples)]
      };
    }
  
    async timeSeries(model, options = {}) {
      const {
        steps = 100,
        initial = 0,
        parameters = {}
      } = options;
  
      const modelType = model.type || 'ar';
      
      if (modelType === 'ar') {
        return await this.arModel(model, options);
      } else if (modelType === 'ma') {
        return await this.maModel(model, options);
      } else if (modelType === 'arma') {
        return await this.armaModel(model, options);
      } else if (modelType === 'random_walk') {
        return await this.randomWalk(options);
      } else {
        throw new Error(`Unknown time series model: ${modelType}`);
      }
    }
  
    async arModel(model, options) {
      const { coefficients = [0.5], intercept = 0, noise = 1 } = model;
      const { steps = 100, initial = null } = options;
      const p = coefficients.length;
  
      const jCode = `
        NB. AR(p) model
        p =: ${p}
        n =: ${steps}
        phi =: ${this.arrayToJ(coefficients)}
        c =: ${intercept}
        sigma =: ${noise}
        
        NB. Initialize series
        y =: (n + p) $ 0
        ${initial ? `y =: (${this.arrayToJ(initial)}) (i. p)} y` : ''}
        
        NB. Generate white noise
        epsilon =: sigma * (n $ 0) + ? n $ 0
        
        NB. Generate AR series
        for_t. p + i. n do.
          ar_term =: +/ phi * (t - >: i. p) { y
          y =: (c + ar_term + t { epsilon) t} y
        end.
        
        NB. Return series starting from index p
        result =: p }. y
        
        NB. Calculate ACF
        acf =: 3 : 0
          data =. y
          mean =. (+/ % #) data
          c0 =. (+/ % #) (data - mean) ^ 2
          
          (i. 20) (] (+/ % #)@:(* (] |. data - mean))@:(data - mean) % c0)"0 1 ]
        )
        
        result ; (acf result)
      `;
  
      const [series, acf] = await this.interpreter.evaluate(jCode);
  
      return {
        type: 'time-series',
        model: 'AR',
        order: p,
        coefficients: coefficients,
        series: series,
        acf: acf,
        statistics: {
          mean: series.reduce((a, b) => a + b) / series.length,
          variance: series.reduce((sum, x) => sum + Math.pow(x - series.reduce((a, b) => a + b) / series.length, 2), 0) / series.length
        }
      };
    }
  
    async randomWalk(options = {}) {
      const {
        steps = 100,
        drift = 0,
        volatility = 1,
        initial = 0,
        dimensions = 1
      } = options;
  
      const jCode = `
        NB. Random walk simulation
        n =: ${steps}
        drift =: ${drift}
        vol =: ${volatility}
        x0 =: ${initial}
        d =: ${dimensions}
        
        ${dimensions === 1 ? `
          NB. 1D random walk
          innovations =: vol * (? n $ 0) + drift
          walk =: x0 , x0 + +/\\ innovations
          
          NB. Calculate statistics
          final =: {: walk
          max_val =: >./ walk
          min_val =: <./ walk
          
          walk ; final ; max_val ; min_val
        ` : `
          NB. Multi-dimensional random walk
          innovations =: drift + vol * ? (n , d) $ 0
          walk =: (1 , d) $ x0
          
          for_i. i. n do.
            new_pos =: ({: walk) + i { innovations
            walk =: walk , new_pos
          end.
          
          walk
        `}
      `;
  
      const result = await this.interpreter.evaluate(jCode);
  
      if (dimensions === 1) {
        const [walk, final, maxVal, minVal] = result;
        return {
          type: 'random-walk',
          dimensions: 1,
          path: walk,
          final_position: final,
          max_position: maxVal,
          min_position: minVal,
          total_distance: Math.abs(final - initial),
          parameters: { drift, volatility, steps }
        };
      } else {
        return {
          type: 'random-walk',
          dimensions: dimensions,
          path: result,
          final_position: result[result.length - 1],
          parameters: { drift, volatility, steps }
        };
      }
    }
  
    async markovChain(transitionMatrix, options = {}) {
      const {
        steps = 100,
        initial = 0,
        stationary = false
      } = options;
  
      const jCode = `
        NB. Markov chain simulation
        P =: ${this.matrixToJ(transitionMatrix)}
        n_states =: # P
        n_steps =: ${steps}
        
        NB. Validate transition matrix
        row_sums =: +/"1 P
        if. 1e-10 < >./ | row_sums - 1 do.
          'Invalid transition matrix'
        else.
          NB. Initial state
          state =: ${initial}
          path =: , state
          
          NB. Simulate chain
          for_t. i. n_steps do.
            NB. Sample next state
            probs =: state { P
            cumprobs =: +/\\ probs
            u =: ? 0
            state =: +/ u >: cumprobs
            path =: path , state
          end.
          
          NB. Calculate state frequencies
          freq =: (i. n_states) (+/"1@:=) path
          empirical =: freq % +/ freq
          
          ${stationary ? `
            NB. Find stationary distribution
            NB. Solve (P^T - I)π = 0 with sum(π) = 1
            A =: (|: P) - = i. n_states
            A =: A , 1
            b =: (n_states $ 0) , 1
            
            NB. Least squares solution
            pi =: b %. A
            pi =: pi % +/ pi  NB. Normalize
          ` : `
            pi =: n_states $ 0
          `}
          
          path ; empirical ; pi
        end.
      `;
  
      const result = await this.interpreter.evaluate(jCode);
      
      if (typeof result === 'string') {
        throw new Error(result);
      }
  
      const [path, empirical, stationary_dist] = result;
  
      return {
        type: 'markov-chain',
        path: path,
        state_frequencies: empirical,
        stationary_distribution: stationary ? stationary_dist : null,
        transition_matrix: transitionMatrix,
        steps: steps,
        n_states: transitionMatrix.length
      };
    }
  
    async brownianMotion(options = {}) {
      const {
        steps = 1000,
        timeHorizon = 1,
        drift = 0,
        volatility = 1,
        initial = 0
      } = options;
  
      const jCode = `
        NB. Brownian motion simulation
        n =: ${steps}
        T =: ${timeHorizon}
        dt =: T % n
        mu =: ${drift}
        sigma =: ${volatility}
        S0 =: ${initial}
        
        NB. Generate increments
        dW =: (%: dt) * ? n $ 0
        
        NB. Brownian motion with drift
        increments =: (mu * dt) + sigma * dW
        path =: S0 , S0 + +/\\ increments
        
        NB. Time grid
        t =: (i. >: n) * dt
        
        NB. Calculate statistics
        final =: {: path
        max_val =: >./ path
        min_val =: <./ path
        
        NB. Quadratic variation
        qv =: +/ (}: path - }. path) ^ 2
        
        t ; path ; final ; max_val ; min_val ; qv
      `;
  
      const [t, path, final, maxVal, minVal, quadVar] = await this.interpreter.evaluate(jCode);
  
      return {
        type: 'brownian-motion',
        time: t,
        path: path,
        final_value: final,
        max_value: maxVal,
        min_value: minVal,
        quadratic_variation: quadVar,
        theoretical_qv: timeHorizon * volatility * volatility,
        parameters: {
          drift: drift,
          volatility: volatility,
          time_horizon: timeHorizon,
          steps: steps
        }
      };
    }
  
    async geometricBrownianMotion(options = {}) {
      const {
        S0 = 100,
        mu = 0.05,
        sigma = 0.2,
        T = 1,
        steps = 252
      } = options;
  
      const jCode = `
        NB. Geometric Brownian Motion (Black-Scholes model)
        S0 =: ${S0}
        mu =: ${mu}
        sigma =: ${sigma}
        T =: ${T}
        n =: ${steps}
        dt =: T % n
        
        NB. Generate Brownian increments
        dW =: (%: dt) * ? n $ 0
        
        NB. GBM: dS = μS dt + σS dW
        NB. Using exact solution: S(t) = S0 * exp((μ - σ²/2)t + σW(t))
        
        t =: (i. >: n) * dt
        W =: 0 , +/\\ dW
        
        drift_term =: (mu - 0.5 * sigma^2) * t
        diffusion_term =: sigma * W
        
        S =: S0 * ^ drift_term + diffusion_term
        
        NB. Calculate returns
        returns =: }: (}. S - }: S) % }: S
        
        NB. Statistics
        final =: {: S
        max_price =: >./ S
        min_price =: <./ S
        mean_return =: (+/ % #) returns
        vol_realized =: %: (+/ % #) returns ^ 2
        
        t ; S ; returns ; final ; max_price ; min_price ; mean_return ; vol_realized
      `;
  
      const [t, S, returns, final, maxPrice, minPrice, meanReturn, volRealized] = 
        await this.interpreter.evaluate(jCode);
  
      return {
        type: 'geometric-brownian-motion',
        time: t,
        prices: S,
        returns: returns,
        final_price: final,
        max_price: maxPrice,
        min_price: minPrice,
        statistics: {
          mean_return: meanReturn,
          realized_volatility: volRealized * Math.sqrt(steps / T),
          total_return: (final - S0) / S0
        },
        parameters: {
          initial_price: S0,
          drift: mu,
          volatility: sigma,
          time_horizon: T,
          steps: steps
        }
      };
    }
  
    // Helper methods
    defineMonteCarloModel(model) {
      if (typeof model === 'string') {
        return `model =: 3 : '${model}'`;
      } else if (typeof model === 'function') {
        // Convert JS function to J
        return `model =: 3 : '${model.toString()}'`;
      }
      
      // Predefined models
      switch (model.type) {
        case 'pi':
          return `
            model =: 3 : 0
              NB. Estimate π using unit circle
              x =. ? 0
              y =. ? 0
              if. 1 >: (x^2) + (y^2) do. 1 else. 0 end.
            )
          `;
        
        case 'option_pricing':
          const { S0 = 100, K = 100, r = 0.05, sigma = 0.2, T = 1 } = model;
          return `
            model =: 3 : 0
              NB. Black-Scholes Monte Carlo
              z =. ? 0  NB. Standard normal
              ST =. ${S0} * ^ ((${r} - 0.5 * ${sigma}^2) * ${T}) + (${sigma} * %: ${T} * z)
              payoff =. 0 >. ST - ${K}
              payoff * ^ - ${r} * ${T}
            )
          `;
        
        default:
          return `model =: 3 : '0'`;  // Default: return 0
      }
    }
  
    generateRandomVariables(variables) {
      let code = '';
      
      for (const [name, config] of Object.entries(variables)) {
        const { distribution = 'uniform', ...params } = config;
        
        switch (distribution) {
          case 'uniform':
            const { min = 0, max = 1 } = params;
            code += `${name}_samples =: ${min} + (${max - min}) * ? n $ 0\n`;
            break;
          
          case 'normal':
            const { mean = 0, std = 1 } = params;
            code += `
              NB. Box-Muller transform for normal distribution
              u1 =: ? n $ 0
              u2 =: ? n $ 0
              ${name}_samples =: ${mean} + ${std} * (%: _2 * ^. u1) * 2 o. 2p1 * u2\n`;
            break;
          
          case 'exponential':
            const { rate = 1 } = params;
            code += `${name}_samples =: - (^. ? n $ 0) % ${rate}\n`;
            break;
          
          case 'poisson':
            const { lambda = 1 } = params;
            code += `
              NB. Poisson distribution (simplified)
              ${name}_samples =: (n $ ${lambda})\n`;
            break;
          
          default:
            code += `${name}_samples =: n $ 0\n`;
        }
      }
      
      return code;
    }
  
    arrayToJ(arr) {
      if (Array.isArray(arr)) {
        return arr.join(' ');
      }
      return String(arr);
    }
  
    matrixToJ(matrix) {
      if (Array.isArray(matrix[0])) {
        const rows = matrix.map(row => row.join(' '));
        return `(${rows.join(' ; ')})`;
      }
      return this.arrayToJ(matrix);
    }
  
    // Option pricing models
    async optionPricing(option, method = 'monte-carlo', options = {}) {
      const {
        type = 'european',
        payoff = 'call',
        S0 = 100,
        K = 100,
        r = 0.05,
        sigma = 0.2,
        T = 1,
        samples = 10000
      } = option;
  
      if (method === 'monte-carlo') {
        return await this.monteCarloOption(option, options);
      } else if (method === 'binomial') {
        return await this.binomialOption(option, options);
      } else if (method === 'black-scholes') {
        return await this.blackScholes(option);
      }
    }
  
    async blackScholes(option) {
      const { S0, K, r, sigma, T, payoff = 'call' } = option;
  
      const jCode = `
        NB. Black-Scholes formula
        S0 =: ${S0}
        K =: ${K}
        r =: ${r}
        sigma =: ${sigma}
        T =: ${T}
        
        NB. Calculate d1 and d2
        d1 =: ((^. S0 % K) + (r + 0.5 * sigma^2) * T) % (sigma * %: T)
        d2 =: d1 - sigma * %: T
        
        NB. Standard normal CDF approximation
        ndtr =: 3 : 0
          NB. Approximation of normal CDF
          0.5 * >: erf y % %: 2
        )
        
        ${payoff === 'call' ? `
          NB. Call option
          price =: (S0 * ndtr d1) - (K * ^ - r * T * ndtr d2)
        ` : `
          NB. Put option
          price =: (K * ^ - r * T * ndtr - d2) - (S0 * ndtr - d1)
        `}
        
        NB. Greeks
        NB. Delta
        delta =: ${payoff === 'call' ? 'ndtr d1' : '(ndtr d1) - 1'}
        
        NB. Gamma
        phi_d1 =: (^ - 0.5 * d1^2) % %: 2p1
        gamma =: phi_d1 % (S0 * sigma * %: T)
        
        NB. Theta
        theta_daily =: ${payoff === 'call' ? 
          '- ((S0 * phi_d1 * sigma) % (2 * %: T)) - (r * K * ^ - r * T * ndtr d2)' :
          '- ((S0 * phi_d1 * sigma) % (2 * %: T)) + (r * K * ^ - r * T * ndtr - d2)'} % 365
        
        NB. Vega
        vega =: S0 * phi_d1 * %: T % 100
        
        NB. Rho
        rho =: ${payoff === 'call' ? 
          'K * T * ^ - r * T * ndtr d2' :
          '- K * T * ^ - r * T * ndtr - d2'} % 100
        
        price ; delta ; gamma ; theta_daily ; vega ; rho
      `;
  
      const [price, delta, gamma, theta, vega, rho] = await this.interpreter.evaluate(jCode);
  
      return {
        type: 'option-pricing',
        method: 'black-scholes',
        option_type: option.type,
        payoff: payoff,
        price: price,
        greeks: {
          delta: delta,
          gamma: gamma,
          theta: theta,
          vega: vega,
          rho: rho
        },
        parameters: {
          spot: S0,
          strike: K,
          rate: r,
          volatility: sigma,
          time_to_maturity: T
        }
      };
    }
  
    // Optimization algorithms
    async optimize(objective, constraints = null, options = {}) {
      const {
        method = 'gradient-descent',
        initial = null,
        maxIter = 1000,
        tolerance = 1e-6,
        learningRate = 0.01
      } = options;
  
      if (method === 'gradient-descent') {
        return await this.gradientDescent(objective, initial, options);
      } else if (method === 'newton') {
        return await this.newtonOptimization(objective, initial, options);
      } else if (method === 'genetic') {
        return await this.geneticAlgorithm(objective, constraints, options);
      }
    }
  
    async gradientDescent(objective, initial, options) {
      const { maxIter = 1000, tolerance = 1e-6, learningRate = 0.01 } = options;
  
      const jCode = `
        NB. Gradient descent optimization
        ${this.defineObjectiveFunction(objective)}
        
        x0 =: ${this.arrayToJ(initial || [0])}
        alpha =: ${learningRate}
        maxiter =: ${maxIter}
        tol =: ${tolerance}
        
        NB. Numerical gradient
        gradient =: 3 : 0
          x =. y
          h =. 1e-8
          n =. # x
          grad =. n $ 0
          
          for_i. i. n do.
            x_plus =. x
            x_plus =. ((i { x) + h) i} x_plus
            x_minus =. x
            x_minus =. ((i { x) - h) i} x_minus
            
            grad =. ((f x_plus) - (f x_minus)) % (2 * h) i} grad
          end.
          
          grad
        )
        
        NB. Optimization loop
        x =. x0
        path =. , x
        
        for_iter. i. maxiter do.
          grad =. gradient x
          
          NB. Check convergence
          if. tol > >./ | grad do.
            break.
          end.
          
          NB. Update
          x =. x - alpha * grad
          path =. path , x
          
          NB. Adaptive learning rate
          if. 0 = 100 | iter do.
            alpha =. alpha * 0.9
          end.
        end.
        
        NB. Final value and gradient
        fval =. f x
        final_grad =. gradient x
        
        x ; fval ; final_grad ; iter ; path
      `;
  
      const [solution, fval, gradient, iterations, path] = await this.interpreter.evaluate(jCode);
  
      return {
        type: 'optimization',
        method: 'gradient-descent',
        solution: solution,
        objective_value: fval,
        gradient: gradient,
        iterations: iterations,
        converged: iterations < maxIter,
        path: path,
        parameters: {
          learning_rate: learningRate,
          tolerance: tolerance
        }
      };
    }
  
    defineObjectiveFunction(objective) {
      if (typeof objective === 'string') {
        return `f =: 3 : '${objective}'`;
      }
      
      // Predefined test functions
      switch (objective.type) {
        case 'rosenbrock':
          const { a = 1, b = 100 } = objective;
          return `
            f =: 3 : 0
              'x y' =. y
              ${b} * (y - x^2)^2 + ${a} * (${a} - x)^2
            )
          `;
        
        case 'sphere':
          return `f =: 3 : '+/ y ^ 2'`;
        
        case 'rastrigin':
          return `
            f =: 3 : 0
              10 * # y + +/ (y^2) - 10 * 2 o. 2p1 * y
            )
          `;
        
        default:
          return `f =: 3 : '+/ y ^ 2'`;  // Default: sphere function
      }
    }
  }
  
  module.exports = Simulations;