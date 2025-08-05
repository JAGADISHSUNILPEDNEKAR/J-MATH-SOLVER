// src/index.js - Main entry point for J Math Solver
const JInterpreter = require('./core/j-interpreter');
const AlgebraModule = require('./modules/algebra');
const StatisticsModule = require('./modules/statistics');
const ModelingModule = require('./modules/modeling');
const { validateInput } = require('./utils/validation');
const { handleError } = require('./utils/error-handler');
const winston = require('winston');

// Configure logger
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.json(),
  transports: [
    new winston.transports.File({ filename: 'error.log', level: 'error' }),
    new winston.transports.File({ filename: 'combined.log' }),
    new winston.transports.Console({
      format: winston.format.simple()
    })
  ]
});

class JMathSolver {
  constructor(options = {}) {
    this.options = {
      debug: false,
      maxExecutionTime: 30000, // 30 seconds
      memoryLimit: 512 * 1024 * 1024, // 512MB
      ...options
    };
    
    this.interpreter = new JInterpreter(this.options);
    this.modules = {
      algebra: new AlgebraModule(this.interpreter),
      statistics: new StatisticsModule(this.interpreter),
      modeling: new ModelingModule(this.interpreter)
    };
    
    logger.info('J Math Solver initialized', { options: this.options });
  }

  // Main solve method
  async solve(expression, options = {}) {
    try {
      // Validate input
      const validation = validateInput(expression);
      if (!validation.valid) {
        throw new Error(`Invalid input: ${validation.error}`);
      }

      // Determine problem type and route to appropriate module
      const problemType = this.detectProblemType(expression);
      logger.info(`Detected problem type: ${problemType}`);

      let result;
      switch (problemType) {
        case 'algebra':
          result = await this.modules.algebra.solve(expression, options);
          break;
        case 'statistics':
          result = await this.modules.statistics.compute(expression, options);
          break;
        case 'modeling':
          result = await this.modules.modeling.simulate(expression, options);
          break;
        default:
          // Direct J expression evaluation
          result = await this.interpreter.evaluate(expression);
      }

      return {
        success: true,
        result: result,
        type: problemType,
        executionTime: this.interpreter.getLastExecutionTime()
      };
    } catch (error) {
      logger.error('Solve error', { error: error.message, expression });
      return handleError(error);
    }
  }

  // Detect problem type from expression
  detectProblemType(expression) {
    const algebraKeywords = /solve|equation|polynomial|factor|expand/i;
    const statsKeywords = /mean|median|variance|correlation|regression/i;
    const modelingKeywords = /matrix|eigenvalue|differential|simulate/i;

    if (algebraKeywords.test(expression)) return 'algebra';
    if (statsKeywords.test(expression)) return 'statistics';
    if (modelingKeywords.test(expression)) return 'modeling';
    
    return 'general';
  }

  // Execute raw J code
  async executeJ(code) {
    try {
      return await this.interpreter.evaluate(code);
    } catch (error) {
      logger.error('J execution error', { error: error.message, code });
      return handleError(error);
    }
  }

  // Get available functions
  getAvailableFunctions() {
    return {
      algebra: this.modules.algebra.getAvailableFunctions(),
      statistics: this.modules.statistics.getAvailableFunctions(),
      modeling: this.modules.modeling.getAvailableFunctions()
    };
  }

  // Set options
  setOptions(options) {
    this.options = { ...this.options, ...options };
    this.interpreter.setOptions(this.options);
  }
}

// Export singleton instance and class
const solver = new JMathSolver();
module.exports = solver;
module.exports.JMathSolver = JMathSolver;