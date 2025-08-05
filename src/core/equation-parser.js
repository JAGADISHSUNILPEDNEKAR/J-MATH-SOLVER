// src/core/equation-parser.js - Mathematical Expression Parser
const math = require('mathjs');

class EquationParser {
  constructor() {
    // Define custom functions for J compatibility
    this.customFunctions = {
      'solve': this.parseSolveExpression.bind(this),
      'factor': this.parseFactorExpression.bind(this),
      'expand': this.parseExpandExpression.bind(this),
      'simplify': this.parseSimplifyExpression.bind(this)
    };
    
    // J operator mapping to mathematical notation
    this.operatorMap = {
      '%': '/', // Division in J
      '^': '**', // Power
      '%:': 'sqrt', // Square root
      '|': 'abs', // Absolute value
      '<.': 'floor', // Floor
      '>.': 'ceil', // Ceiling
      'o.': 'pi*', // Pi times
      '!': 'factorial', // Factorial
      '+/': 'sum', // Sum reduction
      '*/': 'prod', // Product reduction
      '#': 'length', // Length/count
      ',.': 'flatten', // Ravel/flatten
      ',': 'concat', // Concatenate
      '|:': 'transpose', // Transpose
      '%.': 'inv', // Matrix inverse
      '+/ . *': 'dot' // Dot product
    };
  }

  // Parse mathematical expression from various formats
  parse(expression) {
    try {
      // Detect expression type
      const type = this.detectExpressionType(expression);
      
      switch (type) {
        case 'equation':
          return this.parseEquation(expression);
        case 'j-expression':
          return this.parseJExpression(expression);
        case 'function-call':
          return this.parseFunctionCall(expression);
        case 'matrix':
          return this.parseMatrix(expression);
        default:
          return this.parseGeneralExpression(expression);
      }
    } catch (error) {
      throw new Error(`Parse error: ${error.message}`);
    }
  }

  detectExpressionType(expression) {
    expression = expression.trim();
    
    // Check for equation (contains =)
    if (expression.includes('=') && !expression.includes('==')) {
      return 'equation';
    }
    
    // Check for function calls
    if (/^(solve|factor|expand|simplify)\s*\(/i.test(expression)) {
      return 'function-call';
    }
    
    // Check for matrix notation
    if (expression.includes('[[') || expression.match(/^\[\s*\[/)) {
      return 'matrix';
    }
    
    // Check for J-specific operators
    if (this.hasJOperators(expression)) {
      return 'j-expression';
    }
    
    return 'general';
  }

  hasJOperators(expression) {
    const jOperators = ['%:', '+/', '*/', '#', ',.', '|:', '%.', '+/ . *'];
    return jOperators.some(op => expression.includes(op));
  }

  parseEquation(expression) {
    const [left, right] = expression.split('=').map(s => s.trim());
    
    return {
      type: 'equation',
      left: this.parseGeneralExpression(left),
      right: this.parseGeneralExpression(right),
      variables: this.extractVariables(expression),
      original: expression
    };
  }

  parseJExpression(expression) {
    // Convert J operators to standard notation
    let converted = expression;
    
    // Sort operators by length to avoid partial replacements
    const operators = Object.keys(this.operatorMap)
      .sort((a, b) => b.length - a.length);
    
    for (const op of operators) {
      const regex = new RegExp(this.escapeRegex(op), 'g');
      converted = converted.replace(regex, this.operatorMap[op]);
    }
    
    // Handle J array notation [1 2 3] -> [1, 2, 3]
    converted = converted.replace(/\[(\d+(?:\s+\d+)*)\]/g, (match, numbers) => {
      return '[' + numbers.split(/\s+/).join(', ') + ']';
    });
    
    // Handle J verb trains and hooks
    converted = this.parseVerbTrains(converted);
    
    return {
      type: 'j-expression',
      converted: converted,
      original: expression,
      jOperators: this.findUsedJOperators(expression)
    };
  }

  parseVerbTrains(expression) {
    // Handle fork (f g h) -> (x f y) g (x h y)
    // Handle hook (f g) -> x f (g y)
    // This is simplified - full J parsing would be more complex
    return expression;
  }

  findUsedJOperators(expression) {
    const used = [];
    for (const [op, _] of Object.entries(this.operatorMap)) {
      if (expression.includes(op)) {
        used.push(op);
      }
    }
    return used;
  }

  parseFunctionCall(expression) {
    const match = expression.match(/^(\w+)\s*\((.*)\)$/);
    if (!match) {
      throw new Error('Invalid function call syntax');
    }
    
    const [_, functionName, args] = match;
    const parsedArgs = this.parseFunctionArguments(args);
    
    return {
      type: 'function-call',
      function: functionName.toLowerCase(),
      arguments: parsedArgs,
      original: expression
    };
  }

  parseFunctionArguments(args) {
    // Handle nested parentheses and commas
    const parsed = [];
    let current = '';
    let depth = 0;
    
    for (let i = 0; i < args.length; i++) {
      const char = args[i];
      if (char === '(' || char === '[') depth++;
      if (char === ')' || char === ']') depth--;
      
      if (char === ',' && depth === 0) {
        parsed.push(this.parseGeneralExpression(current.trim()));
        current = '';
      } else {
        current += char;
      }
    }
    
    if (current.trim()) {
      parsed.push(this.parseGeneralExpression(current.trim()));
    }
    
    return parsed;
  }

  parseMatrix(expression) {
    try {
      // Use mathjs to parse matrix notation
      const matrix = math.evaluate(expression);
      
      return {
        type: 'matrix',
        value: matrix,
        dimensions: math.size(matrix).valueOf(),
        original: expression
      };
    } catch (error) {
      // Try J matrix notation: 2 3 $ 1 2 3 4 5 6
      const shapeMatch = expression.match(/(\d+(?:\s+\d+)*)\s*\$\s*(.*)/);
      if (shapeMatch) {
        const shape = shapeMatch[1].split(/\s+/).map(Number);
        const elements = shapeMatch[2].split(/\s+/).map(Number);
        return this.reshapeToMatrix(elements, shape);
      }
      
      throw error;
    }
  }

  reshapeToMatrix(elements, shape) {
    if (shape.length === 1) {
      return {
        type: 'matrix',
        value: elements.slice(0, shape[0]),
        dimensions: shape,
        original: `${shape.join(' ')} $ ${elements.join(' ')}`
      };
    }
    
    if (shape.length === 2) {
      const [rows, cols] = shape;
      const matrix = [];
      for (let i = 0; i < rows; i++) {
        matrix.push(elements.slice(i * cols, (i + 1) * cols));
      }
      return {
        type: 'matrix',
        value: matrix,
        dimensions: shape,
        original: `${shape.join(' ')} $ ${elements.join(' ')}`
      };
    }
    
    // Higher dimensional arrays
    return {
      type: 'tensor',
      value: elements,
      dimensions: shape,
      original: `${shape.join(' ')} $ ${elements.join(' ')}`
    };
  }

  parseGeneralExpression(expression) {
    try {
      // Try to parse with mathjs
      const node = math.parse(expression);
      
      return {
        type: 'expression',
        node: node,
        variables: this.extractVariables(expression),
        original: expression
      };
    } catch (error) {
      // Fallback for J-specific syntax
      return {
        type: 'j-raw',
        expression: expression,
        original: expression
      };
    }
  }

  extractVariables(expression) {
    const variables = new Set();
    
    // Remove strings and numbers
    const cleaned = expression
      .replace(/'[^']*'/g, '')
      .replace(/"[^"]*"/g, '')
      .replace(/\d+\.?\d*/g, '');
    
    // Extract variable names (alphanumeric + underscore)
    const matches = cleaned.match(/[a-zA-Z_]\w*/g);
    
    if (matches) {
      matches.forEach(match => {
        // Filter out function names and keywords
        if (!this.isKeyword(match)) {
          variables.add(match);
        }
      });
    }
    
    return Array.from(variables);
  }

  isKeyword(word) {
    const keywords = [
      'solve', 'factor', 'expand', 'simplify', 'sin', 'cos', 'tan',
      'sqrt', 'abs', 'log', 'ln', 'exp', 'floor', 'ceil', 'round',
      'sum', 'prod', 'mean', 'variance', 'stddev', 'factorial',
      'det', 'inv', 'transpose', 'eigenvalues', 'trace'
    ];
    
    return keywords.includes(word.toLowerCase());
  }

  parseSolveExpression(args) {
    if (args.length < 1) {
      throw new Error('solve() requires at least one argument');
    }
    
    const equation = args[0];
    const variable = args[1] || this.extractVariables(equation.original)[0];
    
    return {
      type: 'solve',
      equation: equation,
      variable: variable,
      method: args[2] || 'auto'
    };
  }

  parseFactorExpression(args) {
    if (args.length < 1) {
      throw new Error('factor() requires an expression');
    }
    
    return {
      type: 'factor',
      expression: args[0]
    };
  }

  parseExpandExpression(args) {
    if (args.length < 1) {
      throw new Error('expand() requires an expression');
    }
    
    return {
      type: 'expand',
      expression: args[0]
    };
  }

  parseSimplifyExpression(args) {
    if (args.length < 1) {
      throw new Error('simplify() requires an expression');
    }
    
    return {
      type: 'simplify',
      expression: args[0],
      rules: args[1] || []
    };
  }

  escapeRegex(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  // Convert parsed expression back to J notation
  toJ(parsed) {
    switch (parsed.type) {
      case 'equation':
        return `${this.expressionToJ(parsed.left)} = ${this.expressionToJ(parsed.right)}`;
      
      case 'matrix':
        return this.matrixToJ(parsed.value);
      
      case 'j-expression':
      case 'j-raw':
        return parsed.original;
      
      case 'expression':
        return this.nodeToJ(parsed.node);
      
      default:
        return parsed.original;
    }
  }

  expressionToJ(expr) {
    if (expr.type === 'j-raw') {
      return expr.expression;
    }
    return this.nodeToJ(expr.node);
  }

  nodeToJ(node) {
    // Convert mathjs AST node to J notation
    // This is a simplified implementation
    return node.toString();
  }

  matrixToJ(matrix) {
    if (Array.isArray(matrix[0])) {
      // 2D matrix
      const rows = matrix.map(row => row.join(' ')).join(' ; ');
      return `(${rows})`;
    } else {
      // 1D array
      return matrix.join(' ');
    }
  }

  // Additional utility methods for advanced parsing
  
  // Parse polynomial expressions
  parsePolynomial(expression) {
    const coeffPattern = /([+-]?\d*\.?\d*)\s*\*?\s*([a-zA-Z]+)\s*\^?\s*(\d*)/g;
    const coefficients = {};
    let match;
    
    while ((match = coeffPattern.exec(expression)) !== null) {
      const [_, coeff, variable, power] = match;
      const coefficient = coeff === '' || coeff === '+' ? 1 : 
                         coeff === '-' ? -1 : parseFloat(coeff);
      const exponent = power === '' ? 1 : parseInt(power);
      
      if (!coefficients[variable]) coefficients[variable] = {};
      coefficients[variable][exponent] = coefficient;
    }
    
    return {
      type: 'polynomial',
      coefficients: coefficients,
      original: expression
    };
  }

  // Parse system of equations
  parseSystem(expressions) {
    if (!Array.isArray(expressions)) {
      expressions = expressions.split(/[;\n]/);
    }
    
    const equations = expressions.map(expr => this.parseEquation(expr.trim()));
    const allVariables = new Set();
    
    equations.forEach(eq => {
      eq.variables.forEach(v => allVariables.add(v));
    });
    
    return {
      type: 'system',
      equations: equations,
      variables: Array.from(allVariables),
      count: equations.length
    };
  }

  // Parse differential equations
  parseDifferentialEquation(expression) {
    const derivativePattern = /d(\w+)\/d(\w+)|(\w+)'/g;
    const derivatives = [];
    let match;
    
    while ((match = derivativePattern.exec(expression)) !== null) {
      if (match[1] && match[2]) {
        derivatives.push({
          dependent: match[1],
          independent: match[2],
          order: 1
        });
      } else if (match[3]) {
        derivatives.push({
          dependent: match[3],
          order: 1
        });
      }
    }
    
    return {
      type: 'differential-equation',
      derivatives: derivatives,
      original: expression,
      order: Math.max(...derivatives.map(d => d.order))
    };
  }

  // Validate expression syntax
  validate(expression) {
    try {
      const parsed = this.parse(expression);
      return {
        valid: true,
        type: parsed.type,
        variables: parsed.variables || []
      };
    } catch (error) {
      return {
        valid: false,
        error: error.message
      };
    }
  }

  // Get expression complexity score
  getComplexity(expression) {
    const parsed = this.parse(expression);
    let complexity = 0;
    
    // Base complexity
    complexity += expression.length * 0.1;
    
    // Variable complexity
    if (parsed.variables) {
      complexity += parsed.variables.length * 2;
    }
    
    // Operation complexity
    const operations = expression.match(/[+\-*/^()]/g) || [];
    complexity += operations.length;
    
    // Function complexity
    const functions = expression.match(/\b(sin|cos|tan|log|ln|exp|sqrt)\b/g) || [];
    complexity += functions.length * 3;
    
    return Math.round(complexity);
  }

  // Format expression for display
  format(parsed, options = {}) {
    const { notation = 'standard', precision = 6 } = options;
    
    switch (notation) {
      case 'j':
        return this.toJ(parsed);
      case 'latex':
        return this.toLatex(parsed);
      case 'standard':
      default:
        return this.toStandard(parsed, precision);
    }
  }

  toStandard(parsed, precision) {
    // Convert to standard mathematical notation
    return parsed.original;
  }

  toLatex(parsed) {
    // Convert to LaTeX notation (simplified)
    let latex = parsed.original;
    
    // Replace common patterns
    latex = latex.replace(/\*\*/g, '^');
    latex = latex.replace(/sqrt\(([^)]+)\)/g, '\\sqrt{$1}');
    latex = latex.replace(/(\w+)\^(\w+)/g, '$1^{$2}');
    latex = latex.replace(/\/(\w+)/g, '\\frac{1}{$1}');
    
    return latex;
  }
}

module.exports = EquationParser;