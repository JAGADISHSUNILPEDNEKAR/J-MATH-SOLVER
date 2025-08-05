// src/modules/algebra/index.js - Algebra Module
const LinearSolver = require('./linear-solver');
const NonlinearSolver = require('./nonlinear-solver');
const SymbolicSolver = require('./symbolic');
const EquationParser = require('../../core/equation-parser');

class AlgebraModule {
  constructor(interpreter) {
    this.interpreter = interpreter;
    this.parser = new EquationParser();
    this.linearSolver = new LinearSolver(interpreter);
    this.nonlinearSolver = new NonlinearSolver(interpreter);
    this.symbolicSolver = new SymbolicSolver(interpreter);
  }

  async solve(expression, options = {}) {
    try {
      // Parse the expression
      const parsed = this.parser.parse(expression);
      
      switch (parsed.type) {
        case 'equation':
          return await this.solveEquation(parsed, options);
        
        case 'function-call':
          return await this.handleFunctionCall(parsed, options);
        
        case 'expression':
          return await this.evaluateExpression(parsed, options);
        
        default:
          // Pass to J interpreter
          return await this.interpreter.evaluate(expression);
      }
    } catch (error) {
      throw new Error(`Algebra error: ${error.message}`);
    }
  }

  async solveEquation(parsed, options) {
    const { left, right, variables, original } = parsed;
    
    // Determine if linear or nonlinear
    const isLinear = this.isLinearEquation(parsed);
    
    if (isLinear && variables.length === 1) {
      // Single linear equation
      return await this.linearSolver.solveSingle(parsed, options);
    } else if (isLinear && variables.length > 1) {
      // System of linear equations (needs multiple equations)
      return await this.linearSolver.solveSystem([parsed], options);
    } else {
      // Nonlinear equation
      return await this.nonlinearSolver.solve(parsed, options);
    }
  }

  async handleFunctionCall(parsed, options) {
    const { function: func, arguments: args } = parsed;
    
    switch (func) {
      case 'solve':
        return await this.solveFunctionCall(args, options);
      
      case 'factor':
        return await this.symbolicSolver.factor(args[0], options);
      
      case 'expand':
        return await this.symbolicSolver.expand(args[0], options);
      
      case 'simplify':
        return await this.symbolicSolver.simplify(args[0], options);
      
      default:
        throw new Error(`Unknown function: ${func}`);
    }
  }

  async solveFunctionCall(args, options) {
    if (args.length === 0) {
      throw new Error('solve() requires at least one argument');
    }
    
    const equations = args[0];
    const variable = args[1] || null;
    
    if (Array.isArray(equations)) {
      // System of equations
      const parsed = equations.map(eq => this.parser.parse(eq));
      return await this.linearSolver.solveSystem(parsed, { ...options, variable });
    } else {
      // Single equation
      const parsed = this.parser.parse(equations);
      return await this.solveEquation(parsed, { ...options, variable });
    }
  }

  async evaluateExpression(parsed, options) {
    // Convert to J notation and evaluate
    const jExpression = this.parser.toJ(parsed);
    const result = await this.interpreter.evaluate(jExpression);
    
    return {
      type: 'evaluation',
      expression: parsed.original,
      result: result
    };
  }

  isLinearEquation(parsed) {
    // Check if equation is linear in its variables
    // This is a simplified check - full implementation would analyze the AST
    const expr = parsed.original.toLowerCase();
    
    // Check for nonlinear indicators
    const nonlinearPatterns = [
      /\^[^1]/, // Powers other than 1
      /\*\*/, // Exponentiation
      /sin|cos|tan|log|ln|exp/, // Transcendental functions
      /\w+\s*\*\s*\w+/ // Variable multiplication
    ];
    
    return !nonlinearPatterns.some(pattern => pattern.test(expr));
  }

  getAvailableFunctions() {
    return [
      'solve(equation, [variable]) - Solve algebraic equations',
      'factor(expression) - Factor polynomials',
      'expand(expression) - Expand algebraic expressions',
      'simplify(expression) - Simplify expressions',
      'polynomial(coefficients) - Create polynomial from coefficients',
      'roots(polynomial) - Find polynomial roots',
      'substitute(expression, values) - Substitute values into expression',
      'derivative(expression, variable) - Symbolic differentiation',
      'integral(expression, variable) - Symbolic integration',
      'limit(expression, variable, point) - Calculate limits'
    ];
  }

  // Polynomial operations
  async polynomial(coefficients, variable = 'x') {
    const jCode = `poly =: ${coefficients.join(' ')} & p.`;
    const result = await this.interpreter.evaluate(jCode);
    
    return {
      type: 'polynomial',
      coefficients: coefficients,
      variable: variable,
      degree: coefficients.length - 1,
      j_function: 'poly'
    };
  }

  async roots(polynomial) {
    let coefficients;
    
    if (typeof polynomial === 'object' && polynomial.coefficients) {
      coefficients = polynomial.coefficients;
    } else if (Array.isArray(polynomial)) {
      coefficients = polynomial;
    } else {
      // Parse polynomial expression
      const parsed = this.parser.parse(polynomial);
      coefficients = this.extractCoefficients(parsed);
    }
    
    const jCode = `p. ${coefficients.join(' ')}`;
    const roots = await this.interpreter.evaluate(jCode);
    
    return {
      type: 'polynomial',
      expression: polynomial,
      roots: Array.isArray(roots) ? roots : [roots],
      coefficients: coefficients
    };
  }

  extractCoefficients(parsed) {
    // Extract polynomial coefficients from parsed expression
    // This is a simplified implementation
    return [1, 0, -1]; // Placeholder
  }

  // Calculus operations
  async derivative(expression, variable = 'x', options = {}) {
    const parsed = this.parser.parse(expression);
    
    if (options.symbolic) {
      return await this.symbolicSolver.differentiate(parsed, variable);
    }
    
    // Numerical derivative using J
    const jCode = `
      f =: ${this.parser.toJ(parsed)}
      df =: D. 1
      df f
    `;
    
    const result = await this.interpreter.evaluate(jCode);
    
    return {
      type: 'derivative',
      expression: expression,
      variable: variable,
      derivative: result
    };
  }

  async integral(expression, variable = 'x', options = {}) {
    const parsed = this.parser.parse(expression);
    
    if (options.symbolic) {
      return await this.symbolicSolver.integrate(parsed, variable);
    }
    
    // Numerical integration using J
    const { lower = 0, upper = 1 } = options;
    const jCode = `
      f =: ${this.parser.toJ(parsed)}
      integral =: ${lower} ${upper} f d. _1
      integral
    `;
    
    const result = await this.interpreter.evaluate(jCode);
    
    return {
      type: 'integral',
      expression: expression,
      variable: variable,
      bounds: { lower, upper },
      result: result
    };
  }

  async limit(expression, variable, point, options = {}) {
    const parsed = this.parser.parse(expression);
    const { direction = 'both' } = options;
    
    // Numerical limit calculation using J
    const h = 1e-8;
    let jCode;
    
    if (direction === 'left') {
      jCode = `
        f =: ${this.parser.toJ(parsed)}
        lim =: f ${point} - ${h}
        lim
      `;
    } else if (direction === 'right') {
      jCode = `
        f =: ${this.parser.toJ(parsed)}
        lim =: f ${point} + ${h}
        lim
      `;
    } else {
      // Two-sided limit
      jCode = `
        f =: ${this.parser.toJ(parsed)}
        left =: f ${point} - ${h}
        right =: f ${point} + ${h}
        if. left isclose right do. left else. 'DNE' end.
      `;
    }
    
    const result = await this.interpreter.evaluate(jCode);
    
    return {
      type: 'limit',
      expression: expression,
      variable: variable,
      point: point,
      direction: direction,
      result: result
    };
  }
}

module.exports = AlgebraModule;