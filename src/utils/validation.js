// src/utils/validation.js - Input Validation
const Joi = require('joi');

// Expression validation schemas
const schemas = {
  algebraicExpression: Joi.string()
    .pattern(/^[a-zA-Z0-9\s\+\-\*\/\^\(\)\=\.\,\[\]]+$/)
    .min(1)
    .max(1000),
  
  numericArray: Joi.array()
    .items(Joi.number())
    .min(1),
  
  matrix: Joi.array()
    .items(Joi.array().items(Joi.number()))
    .min(1),
  
  statisticsData: Joi.alternatives().try(
    Joi.array().items(Joi.number()),
    Joi.string().pattern(/^[\d\s\,\.\-]+$/),
    Joi.object()
  ),
  
  jExpression: Joi.string()
    .max(5000)
};

function validateInput(expression) {
  try {
    // Check for potentially dangerous patterns
    const dangerous = [
      /system\s*\(/i,
      /exec\s*\(/i,
      /eval\s*\(/i,
      /require\s*\(/i,
      /import\s*\(/i,
      /\bfile\b/i,
      /\bfs\b/i,
      /process\./i,
      /__proto__/i,
      /constructor\s*\(/i
    ];
    
    for (const pattern of dangerous) {
      if (pattern.test(expression)) {
        return {
          valid: false,
          error: 'Expression contains potentially unsafe patterns'
        };
      }
    }
    
    // Check expression length
    if (expression.length > 5000) {
      return {
        valid: false,
        error: 'Expression too long (max 5000 characters)'
      };
    }
    
    // Check for balanced parentheses and brackets
    if (!areParenthesesBalanced(expression)) {
      return {
        valid: false,
        error: 'Unbalanced parentheses or brackets'
      };
    }
    
    return {
      valid: true,
      type: detectExpressionType(expression)
    };
  } catch (error) {
    return {
      valid: false,
      error: error.message
    };
  }
}

function areParenthesesBalanced(expr) {
  const stack = [];
  const pairs = {
    '(': ')',
    '[': ']',
    '{': '}'
  };
  
  for (const char of expr) {
    if (char in pairs) {
      stack.push(char);
    } else if (Object.values(pairs).includes(char)) {
      if (stack.length === 0) return false;
      const last = stack.pop();
      if (pairs[last] !== char) return false;
    }
  }
  
  return stack.length === 0;
}

function detectExpressionType(expr) {
  // Detect the type of mathematical expression
  if (/^[\d\s\[\]\,\.]+$/.test(expr)) {
    return 'numeric-data';
  }
  
  if (expr.includes('=')) {
    return 'equation';
  }
  
  if (/\b(mean|median|variance|corr|regression)\b/i.test(expr)) {
    return 'statistics';
  }
  
  if (/\b(matrix|det|inv|eigenvalue|svd)\b/i.test(expr)) {
    return 'linear-algebra';
  }
  
  if (/\b(ode|pde|differential)\b/i.test(expr)) {
    return 'differential-equation';
  }
  
  if (/\b(solve|factor|expand|simplify)\b/i.test(expr)) {
    return 'algebra';
  }
  
  return 'general';
}

function validateMatrix(matrix) {
  if (!Array.isArray(matrix)) {
    return { valid: false, error: 'Matrix must be an array' };
  }
  
  if (matrix.length === 0) {
    return { valid: false, error: 'Matrix cannot be empty' };
  }
  
  const firstRowLength = Array.isArray(matrix[0]) ? matrix[0].length : 1;
  
  for (let i = 0; i < matrix.length; i++) {
    if (Array.isArray(matrix[i])) {
      if (matrix[i].length !== firstRowLength) {
        return { 
          valid: false, 
          error: `Row ${i} has different length than first row` 
        };
      }
      
      for (let j = 0; j < matrix[i].length; j++) {
        if (typeof matrix[i][j] !== 'number' || isNaN(matrix[i][j])) {
          return { 
            valid: false, 
            error: `Element at position [${i}][${j}] is not a valid number` 
          };
        }
      }
    } else if (typeof matrix[i] !== 'number' || isNaN(matrix[i])) {
      return { 
        valid: false, 
        error: `Element at position [${i}] is not a valid number` 
      };
    }
  }
  
  return { 
    valid: true, 
    rows: matrix.length, 
    cols: firstRowLength,
    isVector: !Array.isArray(matrix[0])
  };
}

function validateStatisticsData(data) {
  if (Array.isArray(data)) {
    const validation = schemas.numericArray.validate(data);
    if (validation.error) {
      return { valid: false, error: validation.error.message };
    }
    
    return { 
      valid: true, 
      type: 'array',
      length: data.length,
      hasNaN: data.some(v => isNaN(v))
    };
  }
  
  if (typeof data === 'string') {
    // Try to parse as comma or space separated values
    const values = data.split(/[\s,]+/).map(v => parseFloat(v));
    
    if (values.some(v => isNaN(v))) {
      return { valid: false, error: 'String contains non-numeric values' };
    }
    
    return { 
      valid: true, 
      type: 'string',
      parsed: values,
      length: values.length
    };
  }
  
  return { valid: false, error: 'Data must be an array or string of numbers' };
}

function validateOptions(options, allowedOptions) {
  const unknown = Object.keys(options).filter(key => !allowedOptions.includes(key));
  
  if (unknown.length > 0) {
    return {
      valid: false,
      error: `Unknown options: ${unknown.join(', ')}`
    };
  }
  
  return { valid: true };
}

function sanitizeExpression(expr) {
  // Remove potentially dangerous characters while preserving mathematical notation
  return expr
    .replace(/[<>]/g, '')  // Remove angle brackets
    .replace(/[`'"]/g, '')  // Remove quotes
    .replace(/\$/g, '')     // Remove shell variable syntax
    .replace(/;/g, ',')     // Replace semicolons with commas
    .trim();
}

module.exports = {
  validateInput,
  validateMatrix,
  validateStatisticsData,
  validateOptions,
  sanitizeExpression,
  areParenthesesBalanced,
  detectExpressionType
};