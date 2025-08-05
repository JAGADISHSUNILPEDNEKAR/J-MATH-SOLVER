// src/api/routes.js - API Routes
const express = require('express');
const router = express.Router();
const solver = require('../index');
const { validateInput } = require('../utils/validation');
const { handleError } = require('../utils/error-handler');

// Solve endpoint
router.post('/solve', async (req, res) => {
  try {
    const { expression, options = {} } = req.body;
    
    if (!expression) {
      return res.status(400).json({
        success: false,
        error: 'Expression is required'
      });
    }

    // Validate input
    const validation = validateInput(expression);
    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        error: validation.error
      });
    }

    // Solve
    const result = await solver.solve(expression, options);
    
    res.json(result);
  } catch (error) {
    const errorResponse = handleError(error);
    res.status(500).json(errorResponse);
  }
});

// Execute J code
router.post('/execute', async (req, res) => {
  try {
    const { code, options = {} } = req.body;
    
    if (!code) {
      return res.status(400).json({
        success: false,
        error: 'Code is required'
      });
    }

    // Execute
    const result = await solver.executeJ(code);
    
    res.json({
      success: true,
      result: result
    });
  } catch (error) {
    const errorResponse = handleError(error);
    res.status(500).json(errorResponse);
  }
});

// Algebra endpoints
router.post('/algebra/solve', async (req, res) => {
  try {
    const { equation, variable, options = {} } = req.body;
    
    const result = await solver.modules.algebra.solve(equation, {
      ...options,
      variable
    });
    
    res.json({
      success: true,
      ...result
    });
  } catch (error) {
    const errorResponse = handleError(error);
    res.status(500).json(errorResponse);
  }
});

router.post('/algebra/factor', async (req, res) => {
  try {
    const { expression, options = {} } = req.body;
    
    const result = await solver.modules.algebra.factor(expression, options);
    
    res.json({
      success: true,
      ...result
    });
  } catch (error) {
    const errorResponse = handleError(error);
    res.status(500).json(errorResponse);
  }
});

// Statistics endpoints
router.post('/statistics/descriptive', async (req, res) => {
  try {
    const { data, operation = 'summary' } = req.body;
    
    if (!data || !Array.isArray(data)) {
      return res.status(400).json({
        success: false,
        error: 'Data array is required'
      });
    }

    const result = await solver.solve(`${operation} ${JSON.stringify(data)}`);
    
    res.json({
      success: true,
      ...result
    });
  } catch (error) {
    const errorResponse = handleError(error);
    res.status(500).json(errorResponse);
  }
});

router.post('/statistics/regression', async (req, res) => {
  try {
    const { x, y, type = 'linear' } = req.body;
    
    if (!x || !y || x.length !== y.length) {
      return res.status(400).json({
        success: false,
        error: 'Valid x and y arrays of same length required'
      });
    }

    const result = await solver.modules.statistics.inferential.regression(x, y, { type });
    
    res.json({
      success: true,
      ...result
    });
  } catch (error) {
    const errorResponse = handleError(error);
    res.status(500).json(errorResponse);
  }
});

// Linear algebra endpoints
router.post('/linalg/multiply', async (req, res) => {
  try {
    const { A, B } = req.body;
    
    const result = await solver.modules.modeling.linearAlgebra.matrixMultiply(A, B);
    
    res.json({
      success: true,
      ...result
    });
  } catch (error) {
    const errorResponse = handleError(error);
    res.status(500).json(errorResponse);
  }
});

router.post('/linalg/eigenvalues', async (req, res) => {
  try {
    const { matrix } = req.body;
    
    const result = await solver.modules.modeling.linearAlgebra.eigenvalues(matrix);
    
    res.json({
      success: true,
      ...result
    });
  } catch (error) {
    const errorResponse = handleError(error);
    res.status(500).json(errorResponse);
  }
});

// ODE endpoints
router.post('/ode/solve', async (req, res) => {
  try {
    const { equation, initial, options = {} } = req.body;
    
    const result = await solver.modules.modeling.ode.solve(equation, initial, options);
    
    res.json({
      success: true,
      ...result
    });
  } catch (error) {
    const errorResponse = handleError(error);
    res.status(500).json(errorResponse);
  }
});

// Simulation endpoints
router.post('/simulate/montecarlo', async (req, res) => {
  try {
    const { model, options = {} } = req.body;
    
    const result = await solver.modules.modeling.simulations.monteCarlo(model, options);
    
    res.json({
      success: true,
      ...result
    });
  } catch (error) {
    const errorResponse = handleError(error);
    res.status(500).json(errorResponse);
  }
});

// Batch processing
router.post('/batch', async (req, res) => {
  try {
    const { expressions } = req.body;
    
    if (!Array.isArray(expressions)) {
      return res.status(400).json({
        success: false,
        error: 'Expressions array is required'
      });
    }

    const results = await Promise.all(
      expressions.map(async (expr) => {
        try {
          return await solver.solve(expr.expression, expr.options || {});
        } catch (error) {
          return handleError(error);
        }
      })
    );

    res.json({
      success: true,
      results: results
    });
  } catch (error) {
    const errorResponse = handleError(error);
    res.status(500).json(errorResponse);
  }
});

// Get available functions
router.get('/functions', (req, res) => {
  const functions = solver.getAvailableFunctions();
  
  res.json({
    success: true,
    functions: functions
  });
});

// Get supported operations
router.get('/operations', (req, res) => {
  res.json({
    success: true,
    operations: {
      algebra: [
        'solve', 'factor', 'expand', 'simplify',
        'derivative', 'integral', 'limit'
      ],
      statistics: [
        'mean', 'median', 'mode', 'variance', 'stddev',
        'ttest', 'correlation', 'regression', 'anova'
      ],
      linearAlgebra: [
        'multiply', 'determinant', 'inverse', 'eigenvalues',
        'svd', 'lu', 'qr', 'rank', 'trace'
      ],
      calculus: [
        'derivative', 'integral', 'limit', 'taylor'
      ],
      simulation: [
        'montecarlo', 'randomwalk', 'brownian', 'markov'
      ]
    }
  });
});

module.exports = router;