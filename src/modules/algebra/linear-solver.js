// src/modules/algebra/linear-solver.js - Linear Equation Solver
const math = require('mathjs');

class LinearSolver {
  constructor(interpreter) {
    this.interpreter = interpreter;
  }

  async solveSingle(equation, options = {}) {
    const { left, right, variables } = equation;
    const variable = options.variable || variables[0];
    
    if (!variable) {
      throw new Error('No variable found in equation');
    }
    
    // Convert to standard form: ax + b = c
    const jCode = `
      NB. Solve linear equation
      NB. ${equation.original}
      
      NB. Extract coefficients
      coeff =: ${this.extractCoefficient(left, variable)}
      const =: ${this.extractConstant(left, variable)}
      rhs =: ${this.extractConstant(right)}
      
      NB. Solve for variable
      solution =: (rhs - const) % coeff
      solution
    `;
    
    const solution = await this.interpreter.evaluate(jCode);
    
    return {
      type: 'equation-solution',
      equation: equation.original,
      variable: variable,
      solutions: [solution],
      method: 'linear-algebraic'
    };
  }

  async solveSystem(equations, options = {}) {
    if (equations.length === 0) {
      throw new Error('No equations provided');
    }
    
    // Extract all variables
    const allVariables = new Set();
    equations.forEach(eq => {
      eq.variables.forEach(v => allVariables.add(v));
    });
    
    const variables = Array.from(allVariables).sort();
    const n = equations.length;
    const m = variables.length;
    
    if (n !== m) {
      throw new Error(`System has ${n} equations but ${m} variables`);
    }
    
    // Build coefficient matrix A and constant vector b
    const A = [];
    const b = [];
    
    for (const eq of equations) {
      const row = [];
      for (const variable of variables) {
        row.push(this.extractCoefficient(eq.left, variable));
      }
      A.push(row);
      b.push(this.extractConstant(eq.right));
    }
    
    // Solve using J's matrix division
    const jCode = `
      NB. Solve system of linear equations
      A =: ${this.matrixToJ(A)}
      b =: ${b.join(' ')}
      
      NB. Check if system is solvable
      rank_A =: # ~. A
      rank_Ab =: # ~. A ,. b
      
      if. rank_A ~: rank_Ab do.
        'No solution'
      elseif. rank_A < ${m} do.
        'Infinite solutions'
      else.
        NB. Solve Ax = b using matrix division
        x =: b %. A
        x
      end.
    `;
    
    const result = await this.interpreter.evaluate(jCode);
    
    if (typeof result === 'string') {
      return {
        type: 'equation-solution',
        equations: equations.map(eq => eq.original),
        variables: variables,
        status: result,
        method: 'gaussian-elimination'
      };
    }
    
    const solutions = {};
    variables.forEach((v, i) => {
      solutions[v] = result[i];
    });
    
    return {
      type: 'equation-solution',
      equations: equations.map(eq => eq.original),
      variables: variables,
      solutions: solutions,
      method: 'matrix-inversion',
      verification: await this.verifySystem(A, result, b)
    };
  }

  async verifySystem(A, x, b) {
    const jCode = `
      A =: ${this.matrixToJ(A)}
      x =: ${Array.isArray(x) ? x.join(' ') : x}
      b =: ${b.join(' ')}
      
      Ax =: A +/ . * x
      residual =: | Ax - b
      max_error =: >./ residual
      
      (Ax ; residual ; max_error)
    `;
    
    const [Ax, residual, maxError] = await this.interpreter.evaluate(jCode);
    
    return {
      computed_b: Ax,
      residual: residual,
      max_error: maxError,
      accurate: maxError < 1e-10
    };
  }

  // LU decomposition for more stable solutions
  async solveLU(A, b) {
    const jCode = `
      NB. LU decomposition with partial pivoting
      lu =: 128!:0
      
      A =: ${this.matrixToJ(A)}
      b =: ${b.join(' ')}
      
      NB. Decompose A = LU
      'L U P' =: lu A
      
      NB. Solve Ly = Pb (forward substitution)
      y =: L backsolve P +/ . * b
      
      NB. Solve Ux = y (backward substitution)
      x =: U backsolve y
      
      x
    `;
    
    return await this.interpreter.evaluate(jCode);
  }

  // QR decomposition for overdetermined systems
  async solveQR(A, b) {
    const jCode = `
      NB. QR decomposition for least squares
      qr =: 128!:0
      
      A =: ${this.matrixToJ(A)}
      b =: ${b.join(' ')}
      
      NB. Decompose A = QR
      'Q R' =: qr A
      
      NB. Solve Rx = Q'b
      x =: R %. (|: Q) +/ . * b
      
      NB. Calculate residual
      residual =: b - A +/ . * x
      norm_residual =: %: +/ *: residual
      
      (x ; norm_residual)
    `;
    
    return await this.interpreter.evaluate(jCode);
  }

  // Helper methods
  extractCoefficient(expression, variable) {
    // Simplified coefficient extraction
    // In a full implementation, this would parse the AST
    if (expression.node) {
      // Use mathjs to extract coefficient
      try {
        const simplified = math.simplify(expression.node);
        const derivative = math.derivative(simplified, variable);
        return derivative.toString();
      } catch {
        return '1';
      }
    }
    return '1';
  }

  extractConstant(expression, variable = null) {
    // Extract constant term
    if (typeof expression === 'number') {
      return expression.toString();
    }
    
    if (expression.node) {
      try {
        // Substitute 0 for all variables to get constant
        const vars = {};
        if (variable) vars[variable] = 0;
        const value = expression.node.evaluate(vars);
        return value.toString();
      } catch {
        return '0';
      }
    }
    
    return '0';
  }

  matrixToJ(matrix) {
    // Convert JavaScript matrix to J notation
    const rows = matrix.map(row => row.join(' '));
    return rows.length === 1 ? rows[0] : `(${rows.join(' ; ')})`;
  }

  // Gaussian elimination with partial pivoting
  async gaussianElimination(augmented) {
    const jCode = `
      NB. Gaussian elimination with partial pivoting
      gauss =: 3 : 0
        A =. y
        n =. # A
        
        for_i. i. <: n do.
          NB. Find pivot
          pivot_row =. i + (i. >./ | i }. i {"1 A)
          
          NB. Swap rows if needed
          if. pivot_row ~: i do.
            A =. (pivot_row , i) C. A
          end.
          
          NB. Eliminate column
          for_j. >: i + i. n - >: i do.
            factor =. (j , i) {:: A % (i , i) {:: A
            A =. A - factor * i { A
          end.
        end.
        
        NB. Back substitution
        x =. n $ 0
        for_i. |. i. n do.
          sum =. +/ (>: i }. i { A) * >: i }. x
          x =. ((i { A) - sum) % (i , i) {:: A
        end.
        
        x
      )
      
      augmented =: ${augmented}
      gauss augmented
    `;
    
    return await this.interpreter.evaluate(jCode);
  }

  // Iterative methods for large sparse systems
  async jacobi(A, b, options = {}) {
    const { maxIter = 1000, tolerance = 1e-6, initial = null } = options;
    
    const n = A.length;
    const x0 = initial || new Array(n).fill(0);
    
    const jCode = `
      NB. Jacobi iteration
      A =: ${this.matrixToJ(A)}
      b =: ${b.join(' ')}
      x0 =: ${x0.join(' ')}
      
      jacobi_iter =: 3 : 0
        'A b x' =. y
        n =. # b
        D =. (<0 1) |: A   NB. Diagonal
        R =. A - D * =@i. n  NB. Remainder
        
        x_new =. (b - R +/ . * x) % D
        x_new
      )
      
      x =. x0
      for_i. i. ${maxIter} do.
        x_old =. x
        x =. jacobi_iter A ; b ; x
        
        if. ${tolerance} > >./ | x - x_old do.
          break.
        end.
      end.
      
      x
    `;
    
    return await this.interpreter.evaluate(jCode);
  }

  async gaussSeidel(A, b, options = {}) {
    const { maxIter = 1000, tolerance = 1e-6, initial = null } = options;
    
    const n = A.length;
    const x0 = initial || new Array(n).fill(0);
    
    const jCode = `
      NB. Gauss-Seidel iteration
      A =: ${this.matrixToJ(A)}
      b =: ${b.join(' ')}
      x0 =: ${x0.join(' ')}
      
      gs_iter =: 3 : 0
        'A b x' =. y
        n =. # b
        x_new =. x
        
        for_i. i. n do.
          sum1 =. +/ (i {. i { A) * i {. x_new
          sum2 =. +/ (>: i }. i { A) * >: i }. x
          x_new =. ((i { b) - sum1 - sum2) % (i , i) {:: A
        end.
        
        x_new
      )
      
      x =. x0
      for_i. i. ${maxIter} do.
        x_old =. x
        x =. gs_iter A ; b ; x
        
        if. ${tolerance} > >./ | x - x_old do.
          break.
        end.
      end.
      
      x
    `;
    
    return await this.interpreter.evaluate(jCode);
  }
}

module.exports = LinearSolver;