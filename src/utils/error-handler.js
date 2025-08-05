// src/utils/error-handler.js - Error Handling
const winston = require('winston');

// Configure error logger
const errorLogger = winston.createLogger({
  level: 'error',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({ filename: 'error.log' }),
    new winston.transports.Console({
      format: winston.format.simple()
    })
  ]
});

class MathSolverError extends Error {
  constructor(message, type = 'general', details = {}) {
    super(message);
    this.name = 'MathSolverError';
    this.type = type;
    this.details = details;
    this.timestamp = new Date().toISOString();
  }
}

function handleError(error) {
  // Log the error
  errorLogger.error({
    message: error.message,
    type: error.type || 'unknown',
    stack: error.stack,
    details: error.details || {}
  });

  // Categorize errors
  const errorResponse = {
    success: false,
    error: error.message,
    type: 'error'
  };

  if (error instanceof MathSolverError) {
    errorResponse.errorType = error.type;
    errorResponse.details = error.details;
  } else if (error.message.includes('J evaluation error')) {
    errorResponse.errorType = 'j-runtime';
    errorResponse.suggestion = 'Check J syntax and expression format';
  } else if (error.message.includes('Invalid input')) {
    errorResponse.errorType = 'validation';
    errorResponse.suggestion = 'Check input format and constraints';
  } else if (error.message.includes('timeout')) {
    errorResponse.errorType = 'timeout';
    errorResponse.suggestion = 'Try a simpler expression or increase timeout';
  } else if (error.message.includes('memory')) {
    errorResponse.errorType = 'memory';
    errorResponse.suggestion = 'Reduce problem size or complexity';
  } else if (error.message.includes('singular') || error.message.includes('divide by zero')) {
    errorResponse.errorType = 'numerical';
    errorResponse.suggestion = 'Check for singular matrices or division by zero';
  } else if (error.message.includes('dimension')) {
    errorResponse.errorType = 'dimension-mismatch';
    errorResponse.suggestion = 'Check matrix/array dimensions compatibility';
  } else {
    errorResponse.errorType = 'unknown';
    errorResponse.suggestion = 'Check expression syntax and try again';
  }

  return errorResponse;
}

function createError(message, type, details) {
  return new MathSolverError(message, type, details);
}

// Specific error factories
const errors = {
  validation: (message, details) => 
    createError(message || 'Invalid input', 'validation', details),
  
  syntax: (message, expression) => 
    createError(message || 'Syntax error', 'syntax', { expression }),
  
  dimension: (message, expected, actual) => 
    createError(
      message || 'Dimension mismatch', 
      'dimension', 
      { expected, actual }
    ),
  
  numerical: (message, value) => 
    createError(
      message || 'Numerical error', 
      'numerical', 
      { value }
    ),
  
  timeout: (duration) => 
    createError(
      'Operation timed out', 
      'timeout', 
      { duration }
    ),
  
  notImplemented: (feature) => 
    createError(
      `Feature not implemented: ${feature}`, 
      'not-implemented', 
      { feature }
    ),
  
  jRuntime: (message, code) => 
    createError(
      `J runtime error: ${message}`, 
      'j-runtime', 
      { code }
    )
};

// Error recovery strategies
function attemptRecovery(error, context) {
  const strategies = {
    'dimension-mismatch': () => {
      // Try to reshape or pad arrays
      if (context.operation === 'matrix-multiply') {
        return {
          suggestion: 'Transpose one of the matrices',
          recovery: 'transpose'
        };
      }
    },
    
    'numerical': () => {
      // Try with different numerical precision
      if (error.details.value === 0) {
        return {
          suggestion: 'Add small epsilon to avoid division by zero',
          recovery: 'add-epsilon'
        };
      }
    },
    
    'timeout': () => {
      // Suggest simpler alternatives
      return {
        suggestion: 'Try with smaller data size or simpler method',
        recovery: 'simplify'
      };
    }
  };

  const strategy = strategies[error.type];
  return strategy ? strategy() : null;
}

// Wrap async functions with error handling
function wrapAsync(fn) {
  return async (...args) => {
    try {
      return await fn(...args);
    } catch (error) {
      return handleError(error);
    }
  };
}

// Validation error formatter
function formatValidationError(validation) {
  if (!validation.error) return null;
  
  const details = validation.error.details.map(detail => ({
    field: detail.path.join('.'),
    message: detail.message,
    type: detail.type
  }));
  
  return createError(
    'Validation failed',
    'validation',
    { errors: details }
  );
}

module.exports = {
  MathSolverError,
  handleError,
  createError,
  errors,
  attemptRecovery,
  wrapAsync,
  formatValidationError,
  errorLogger
};