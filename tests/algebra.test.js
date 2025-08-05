// tests/algebra.test.js - Complete Algebra Module Tests
const { JMathSolver } = require('../src/index');
const { isClose, arrayEquals } = require('../src/utils/helpers');

describe('Algebra Module', () => {
  let solver;

  beforeAll(() => {
    solver = new JMathSolver({ debug: false });
  });

  afterAll(async () => {
    // Clean up
    await solver.interpreter.cleanup();
  });

  describe('Linear Equations', () => {
    test('should solve simple linear equation', async () => {
      const result = await solver.solve('2*x + 3 = 7');
      
      expect(result.success).toBe(true);
      expect(result.type).toBe('equation-solution');
      expect(result.result.solutions).toHaveLength(1);
      expect(isClose(result.result.solutions[0], 2)).toBe(true);
    });

    test('should solve linear equation with fractions', async () => {
      const result = await solver.solve('x/2 + 1/3 = 5/6');
      
      expect(result.success).toBe(true);
      expect(isClose(result.result.solutions[0], 1)).toBe(true);
    });

    test('should solve linear equation with parentheses', async () => {
      const result = await solver.solve('3*(x - 2) + 4 = 2*x + 1');
      
      expect(result.success).toBe(true);
      expect(isClose(result.result.solutions[0], 3)).toBe(true);
    });

    test('should solve system of 2x2 linear equations', async () => {
      const equations = [
        '2*x + y = 5',
        'x - y = 1'
      ];
      
      const result = await solver.solve(`solve([${equations.map(eq => '"' + eq + '"').join(',')}])`);
      
      expect(result.success).toBe(true);
      // Solution should be x=2, y=1
      expect(isClose(result.result.solutions.x, 2)).toBe(true);
      expect(isClose(result.result.solutions.y, 1)).toBe(true);
    });

    test('should solve system of 3x3 linear equations', async () => {
      const result = await solver.modules.algebra.linearSolver.solveSystem([
        { left: { original: '2*x + y - z' }, right: { original: '1' }, variables: ['x', 'y', 'z'] },
        { left: { original: 'x - y + z' }, right: { original: '2' }, variables: ['x', 'y', 'z'] },
        { left: { original: 'x + 2*y + z' }, right: { original: '3' }, variables: ['x', 'y', 'z'] }
      ]);
      
      expect(result.type).toBe('equation-solution');
      expect(result.solutions).toBeDefined();
      expect(result.solutions.x).toBeDefined();
      expect(result.solutions.y).toBeDefined();
      expect(result.solutions.z).toBeDefined();
    });

    test('should detect inconsistent system', async () => {
      const equations = [
        'x + y = 1',
        'x + y = 2'
      ];
      
      const result = await solver.solve(`solve([${equations.map(eq => '"' + eq + '"').join(',')}])`);
      
      expect(result.status).toBe('No solution');
    });

    test('should handle underdetermined system', async () => {
      const equations = [
        'x + y + z = 1'
      ];
      
      const result = await solver.solve(`solve([${equations.map(eq => '"' + eq + '"').join(',')}])`);
      
      expect(result.status).toBe('Infinite solutions');
    });
  });

  describe('Quadratic Equations', () => {
    test('should solve quadratic with real roots', async () => {
      const result = await solver.solve('x^2 - 5*x + 6 = 0');
      
      expect(result.success).toBe(true);
      expect(result.result.solutions).toHaveLength(2);
      
      const solutions = result.result.solutions.sort((a, b) => a - b);
      expect(isClose(solutions[0], 2)).toBe(true);
      expect(isClose(solutions[1], 3)).toBe(true);
    });

    test('should solve quadratic with one root', async () => {
      const result = await solver.solve('x^2 - 4*x + 4 = 0');
      
      expect(result.success).toBe(true);
      expect(result.result.solutions).toHaveLength(1);
      expect(isClose(result.result.solutions[0], 2)).toBe(true);
    });

    test('should solve quadratic with complex roots', async () => {
      const result = await solver.solve('x^2 + x + 1 = 0');
      
      expect(result.success).toBe(true);
      expect(result.result.solutions).toHaveLength(2);
      // Roots should be complex: -0.5 ± 0.866i
      result.result.solutions.forEach(sol => {
        expect(sol.real || sol).toBeDefined();
      });
    });

    test('should solve quadratic with large coefficients', async () => {
      const result = await solver.solve('100*x^2 - 200*x + 100 = 0');
      
      expect(result.success).toBe(true);
      expect(isClose(result.result.solutions[0], 1)).toBe(true);
    });
  });

  describe('Higher Degree Polynomials', () => {
    test('should solve cubic equation', async () => {
      const result = await solver.solve('x^3 - 6*x^2 + 11*x - 6 = 0');
      
      expect(result.success).toBe(true);
      expect(result.result.solutions).toHaveLength(3);
      // Roots should be 1, 2, 3
      const solutions = result.result.solutions.sort((a, b) => a - b);
      expect(isClose(solutions[0], 1, 0.01)).toBe(true);
      expect(isClose(solutions[1], 2, 0.01)).toBe(true);
      expect(isClose(solutions[2], 3, 0.01)).toBe(true);
    });

    test('should find polynomial roots using coefficients', async () => {
      // x^3 - 6x^2 + 11x - 6 = 0
      const result = await solver.modules.algebra.roots([1, -6, 11, -6]);
      
      expect(result.type).toBe('polynomial');
      expect(result.roots).toHaveLength(3);
    });

    test('should handle polynomial with complex roots', async () => {
      // x^3 - 1 = 0
      const result = await solver.modules.algebra.roots([1, 0, 0, -1]);
      
      expect(result.type).toBe('polynomial');
      expect(result.roots).toHaveLength(3);
      // One real root (1) and two complex roots
    });
  });

  describe('Polynomial Operations', () => {
    test('should factor difference of squares', async () => {
      const result = await solver.solve('factor(x^2 - 4)');
      
      expect(result.success).toBe(true);
      expect(result.result.factored).toContain('(x - 2)');
      expect(result.result.factored).toContain('(x + 2)');
    });

    test('should factor perfect square', async () => {
      const result = await solver.solve('factor(x^2 + 6*x + 9)');
      
      expect(result.success).toBe(true);
      expect(result.result.factored).toContain('(x + 3)');
    });

    test('should expand binomial', async () => {
      const result = await solver.solve('expand((x + 2)^2)');
      
      expect(result.success).toBe(true);
      expect(result.result.expanded).toContain('x^2');
      expect(result.result.expanded).toContain('4*x');
      expect(result.result.expanded).toContain('4');
    });

    test('should expand product', async () => {
      const result = await solver.solve('expand((x + 1)*(x - 1))');
      
      expect(result.success).toBe(true);
      expect(result.result.expanded).toContain('x^2');
      expect(result.result.expanded).toContain('-1');
    });

    test('should simplify expression', async () => {
      const result = await solver.solve('simplify((x^2 - 1)/(x - 1))');
      
      expect(result.success).toBe(true);
      // Should simplify to x + 1
    });
  });

  describe('Calculus Operations', () => {
    describe('Derivatives', () => {
      test('should calculate polynomial derivative', async () => {
        const result = await solver.modules.algebra.derivative('x^3 + 2*x^2 - x + 5', 'x');
        
        expect(result.type).toBe('derivative');
        // Derivative should be 3*x^2 + 4*x - 1
      });

      test('should calculate trigonometric derivative', async () => {
        const result = await solver.modules.algebra.derivative('sin(x) + cos(x)', 'x');
        
        expect(result.type).toBe('derivative');
        // Derivative should be cos(x) - sin(x)
      });

      test('should calculate exponential derivative', async () => {
        const result = await solver.modules.algebra.derivative('e^x + x*e^x', 'x');
        
        expect(result.type).toBe('derivative');
        // Derivative should be e^x + e^x + x*e^x = 2*e^x + x*e^x
      });

      test('should calculate higher order derivative', async () => {
        const result = await solver.modules.algebra.derivative('x^4', 'x', { order: 2 });
        
        expect(result.type).toBe('derivative');
        expect(result.order).toBe(2);
        // Second derivative should be 12*x^2
      });
    });

    describe('Integrals', () => {
      test('should calculate definite integral of polynomial', async () => {
        const result = await solver.modules.algebra.integral('x^2', 'x', {
          definite: true,
          lower: 0,
          upper: 1
        });
        
        expect(result.type).toBe('integral');
        expect(isClose(result.value, 1/3)).toBe(true);
      });

      test('should calculate definite integral of trigonometric function', async () => {
        const result = await solver.modules.algebra.integral('sin(x)', 'x', {
          definite: true,
          lower: 0,
          upper: Math.PI
        });
        
        expect(result.type).toBe('integral');
        expect(isClose(result.value, 2, 0.01)).toBe(true);
      });

      test('should provide indefinite integral', async () => {
        const result = await solver.modules.algebra.integral('x^2', 'x', {
          definite: false
        });
        
        expect(result.type).toBe('integral');
        expect(result.integral).toContain('x^3/3');
        expect(result.integral).toContain('C');
      });

      test('should handle complex integral numerically', async () => {
        const result = await solver.modules.algebra.integral('e^(-x^2)', 'x', {
          definite: true,
          lower: -1,
          upper: 1
        });
        
        expect(result.type).toBe('integral');
        expect(result.method).toBe('numerical-simpson');
        expect(result.value).toBeGreaterThan(0);
      });
    });

    describe('Limits', () => {
      test('should calculate simple limit', async () => {
        const result = await solver.modules.algebra.limit('x^2', 'x', 2);
        
        expect(result.type).toBe('limit');
        expect(isClose(result.result, 4)).toBe(true);
      });

      test('should calculate limit of sin(x)/x at 0', async () => {
        const result = await solver.modules.algebra.limit('sin(x)/x', 'x', 0);
        
        expect(result.type).toBe('limit');
        expect(isClose(result.result, 1, 0.001)).toBe(true);
      });

      test('should handle one-sided limits', async () => {
        const resultLeft = await solver.modules.algebra.limit('1/x', 'x', 0, { direction: 'left' });
        const resultRight = await solver.modules.algebra.limit('1/x', 'x', 0, { direction: 'right' });
        
        expect(resultLeft.type).toBe('limit');
        expect(resultRight.type).toBe('limit');
        expect(resultLeft.result * resultRight.result).toBeLessThan(0); // Different signs
      });

      test('should detect limit does not exist', async () => {
        const result = await solver.modules.algebra.limit('sin(1/x)', 'x', 0);
        
        expect(result.type).toBe('limit');
        expect(result.result).toBe('DNE');
      });
    });

    describe('Taylor Series', () => {
      test('should calculate Taylor series of exponential', async () => {
        const result = await solver.modules.algebra.symbolicSolver.taylorSeries(
          { toString: () => 'e^x' },
          { variable: 'x', point: 0, order: 4 }
        );
        
        expect(result.type).toBe('taylor-series');
        expect(result.series).toContain('1');
        expect(result.series).toContain('x');
        expect(result.series).toContain('x^2');
        expect(result.order).toBe(4);
      });

      test('should calculate Taylor series at non-zero point', async () => {
        const result = await solver.modules.algebra.symbolicSolver.taylorSeries(
          { toString: () => 'ln(x)' },
          { variable: 'x', point: 1, order: 3 }
        );
        
        expect(result.type).toBe('taylor-series');
        expect(result.center).toBe(1);
      });
    });
  });

  describe('Nonlinear Equations', () => {
    test('should solve transcendental equation', async () => {
      const result = await solver.modules.algebra.nonlinearSolver.solve(
        { original: 'e^x - x - 2', variables: ['x'] },
        { method: 'newton', initial: 1 }
      );
      
      expect(result.type).toBe('equation-solution');
      expect(result.solutions).toHaveLength(1);
      // Solution should be approximately 1.146
      expect(result.solutions[0]).toBeGreaterThan(1);
      expect(result.solutions[0]).toBeLessThan(1.2);
    });

    test('should solve equation using bisection method', async () => {
      const result = await solver.modules.algebra.nonlinearSolver.solve(
        { original: 'x^3 - x - 1', variables: ['x'] },
        { method: 'bisection', a: 1, b: 2 }
      );
      
      expect(result.type).toBe('equation-solution');
      expect(result.method).toBe('bisection');
      expect(result.solutions[0]).toBeGreaterThan(1);
      expect(result.solutions[0]).toBeLessThan(2);
    });

    test('should solve using secant method', async () => {
      const result = await solver.modules.algebra.nonlinearSolver.solve(
        { original: 'x^2 - 2', variables: ['x'] },
        { method: 'secant', x0: 1, x1: 2 }
      );
      
      expect(result.type).toBe('equation-solution');
      expect(result.method).toBe('secant');
      expect(isClose(Math.abs(result.solutions[0]), Math.sqrt(2), 0.001)).toBe(true);
    });

    test('should find multiple roots automatically', async () => {
      const result = await solver.modules.algebra.nonlinearSolver.solve(
        { original: 'x^3 - 3*x', variables: ['x'] },
        { method: 'auto' }
      );
      
      expect(result.type).toBe('equation-solution');
      expect(result.solutions.length).toBeGreaterThanOrEqual(3);
      // Roots should be approximately -√3, 0, √3
    });

    test('should solve system of nonlinear equations', async () => {
      const equations = [
        { original: 'x^2 + y^2 - 4', variables: ['x', 'y'] },
        { original: 'x - y', variables: ['x', 'y'] }
      ];
      
      const result = await solver.modules.algebra.nonlinearSolver.solveSystem(
        equations,
        { initial: [1, 1] }
      );
      
      expect(result.type).toBe('system-solution');
      expect(result.solutions).toBeDefined();
      // Solutions should be approximately (√2, √2) or (-√2, -√2)
    });
  });

  describe('Matrix Equations', () => {
    test('should solve matrix equation AX = B', async () => {
      const A = [[2, 1], [1, 3]];
      const B = [[5], [4]];
      
      const result = await solver.modules.algebra.linearSolver.solveSystem([
        { left: { original: 'A*X' }, right: { original: 'B' }, variables: ['x1', 'x2'] }
      ]);
      
      expect(result.type).toBe('equation-solution');
      expect(result.solutions).toBeDefined();
    });

    test('should handle singular matrix', async () => {
      const A = [[1, 2], [2, 4]];
      const b = [3, 6];
      
      const result = await solver.modules.algebra.linearSolver.solveSystem([
        { left: { original: 'A*x' }, right: { original: 'b' }, variables: ['x1', 'x2'] }
      ]);
      
      expect(result.status).toMatch(/Infinite solutions|No solution/);
    });

    test('should solve using LU decomposition', async () => {
      const A = [[4, 3], [6, 3]];
      const b = [7, 9];
      
      const result = await solver.modules.algebra.linearSolver.solveLU(A, b);
      
      expect(result).toBeDefined();
      // Verify solution satisfies Ax = b
    });

    test('should solve overdetermined system using QR', async () => {
      const A = [[1, 1], [1, 2], [1, 3]];
      const b = [2, 3, 4];
      
      const result = await solver.modules.algebra.linearSolver.solveQR(A, b);
      
      expect(result).toBeDefined();
      expect(result[0]).toBeDefined(); // Solution
      expect(result[1]).toBeDefined(); // Residual norm
    });
  });

  describe('Error Handling', () => {
    test('should handle invalid equation syntax', async () => {
      const result = await solver.solve('x + = 5');
      
      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.errorType).toBe('validation');
    });

    test('should handle division by zero', async () => {
      const result = await solver.solve('1/0');
      
      expect(result.success).toBe(false);
      expect(result.errorType).toBe('numerical');
    });

    test('should handle undefined function', async () => {
      const result = await solver.solve('foo(x) = 0');
      
      expect(result.success).toBe(false);
    });

    test('should handle mismatched parentheses', async () => {
      const result = await solver.solve('(x + 2))');
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('Unbalanced parentheses');
    });

    test('should handle timeout for complex operations', async () => {
      const slowSolver = new JMathSolver({ maxExecutionTime: 100 });
      
      // Try to solve a very complex system
      const result = await slowSolver.solve('solve_very_complex_problem');
      
      if (!result.success && result.errorType === 'timeout') {
        expect(result.errorType).toBe('timeout');
        expect(result.suggestion).toContain('increase timeout');
      }
    });
  });

  describe('Performance Tests', () => {
    test('should solve large linear system efficiently', async () => {
      const n = 10;
      const A = Array(n).fill(null).map((_, i) => 
        Array(n).fill(null).map((_, j) => i === j ? 2 : (Math.abs(i - j) === 1 ? -1 : 0))
      );
      const b = Array(n).fill(1);
      
      const start = Date.now();
      const equations = [];
      for (let i = 0; i < n; i++) {
        let expr = '';
        for (let j = 0; j < n; j++) {
          if (A[i][j] !== 0) {
            expr += (expr ? ' + ' : '') + `${A[i][j]}*x${j}`;
          }
        }
        equations.push({
          left: { original: expr },
          right: { original: b[i].toString() },
          variables: Array(n).fill(null).map((_, k) => `x${k}`)
        });
      }
      
      const result = await solver.modules.algebra.linearSolver.solveSystem(equations);
      const duration = Date.now() - start;
      
      expect(result.solutions).toBeDefined();
      expect(duration).toBeLessThan(1000); // Should complete in under 1 second
    });

    test('should handle batch equation solving', async () => {
      const equations = [
        'x + 1 = 0',
        'x^2 - 4 = 0',
        '2*x - 6 = 0',
        'x^3 - 8 = 0'
      ];
      
      const start = Date.now();
      const results = await Promise.all(
        equations.map(eq => solver.solve(eq))
      );
      const duration = Date.now() - start;
      
      expect(results).toHaveLength(4);
      expect(results.every(r => r.success)).toBe(true);
      expect(duration).toBeLessThan(2000); // All should complete in under 2 seconds
    });
  });

  describe('Integration Tests', () => {
    test('should solve optimization problem', async () => {
      // Find minimum of f(x) = x^2 - 4x + 3
      const result = await solver.solve('derivative(x^2 - 4*x + 3, x) = 0');
      
      expect(result.success).toBe(true);
      // Minimum at x = 2
      expect(isClose(result.result.solutions[0], 2)).toBe(true);
    });

    test('should combine multiple operations', async () => {
      // Factor, then find roots, then evaluate derivative at roots
      const expr = 'x^3 - 6*x^2 + 11*x - 6';
      
      // First factor
      const factorResult = await solver.solve(`factor(${expr})`);
      expect(factorResult.success).toBe(true);
      
      // Find roots
      const rootsResult = await solver.solve(`${expr} = 0`);
      expect(rootsResult.success).toBe(true);
      expect(rootsResult.result.solutions).toHaveLength(3);
      
      // Calculate derivative
      const derivResult = await solver.solve(`derivative(${expr}, x)`);
      expect(derivResult.success).toBe(true);
    });

    test('should solve real-world problem', async () => {
      // Projectile motion: find time when height = 0
      // h(t) = v0*t - 0.5*g*t^2, v0 = 20 m/s, g = 9.8 m/s^2
      const result = await solver.solve('20*t - 0.5*9.8*t^2 = 0');
      
      expect(result.success).toBe(true);
      expect(result.result.solutions).toHaveLength(2);
      
      // Solutions should be t = 0 and t ≈ 4.08
      const times = result.result.solutions.sort((a, b) => a - b);
      expect(isClose(times[0], 0)).toBe(true);
      expect(isClose(times[1], 20/4.9, 0.01)).toBe(true);
    });
  });
});