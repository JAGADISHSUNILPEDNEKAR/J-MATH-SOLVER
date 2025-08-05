// src/modules/algebra/nonlinear-solver.js - Nonlinear Equation Solver
class NonlinearSolver {
    constructor(interpreter) {
      this.interpreter = interpreter;
    }
  
    async solve(equation, options = {}) {
      const { method = 'auto', initial = 0, tolerance = 1e-10, maxIter = 100 } = options;
      
      // Convert equation to f(x) = 0 form
      const funcDef = this.equationToFunction(equation);
      
      let result;
      
      switch (method) {
        case 'newton':
          result = await this.newtonRaphson(funcDef, initial, tolerance, maxIter);
          break;
        
        case 'bisection':
          const { a = -10, b = 10 } = options;
          result = await this.bisection(funcDef, a, b, tolerance, maxIter);
          break;
        
        case 'secant':
          const { x0 = initial, x1 = initial + 0.1 } = options;
          result = await this.secantMethod(funcDef, x0, x1, tolerance, maxIter);
          break;
        
        case 'brent':
          result = await this.brentMethod(funcDef, options);
          break;
        
        case 'auto':
        default:
          // Try multiple methods and return best result
          result = await this.autoSolve(funcDef, equation, options);
      }
      
      return {
        type: 'equation-solution',
        equation: equation.original,
        variable: equation.variables[0],
        solutions: Array.isArray(result) ? result : [result],
        method: method,
        iterations: result.iterations || null,
        residual: result.residual || null
      };
    }
  
    equationToFunction(equation) {
      // Convert equation to f(x) = 0 form
      const { left, right, variables } = equation;
      const variable = variables[0] || 'x';
      
      return `
        NB. Function definition from equation
        f =: 3 : 0
          ${variable} =. y
          (${left.original}) - (${right.original})
        )
      `;
    }
  
    async newtonRaphson(funcDef, x0, tolerance, maxIter) {
      const jCode = `
        ${funcDef}
        
        NB. Newton-Raphson method
        newton =: 3 : 0
          'x0 tol maxiter' =. y
          x =. x0
          
          for_i. i. maxiter do.
            fx =. f x
            
            NB. Check if solution found
            if. tol > | fx do.
              break.
            end.
            
            NB. Numerical derivative
            h =. 1e-8
            dfx =. (f x + h) - fx % h
            
            NB. Check for zero derivative
            if. 0 = dfx do.
              'Zero derivative' return.
            end.
            
            NB. Newton step
            x_new =. x - fx % dfx
            
            NB. Check convergence
            if. tol > | x_new - x do.
              x =. x_new
              break.
            end.
            
            x =. x_new
          end.
          
          x ; i ; (f x)
        )
        
        'solution iterations residual' =. newton ${x0} ; ${tolerance} ; ${maxIter}
        solution
      `;
      
      const result = await this.interpreter.evaluate(jCode);
      return result;
    }
  
    async bisection(funcDef, a, b, tolerance, maxIter) {
      const jCode = `
        ${funcDef}
        
        NB. Bisection method
        bisect =: 3 : 0
          'a b tol maxiter' =. y
          
          NB. Check if signs are different
          if. 0 >: (f a) * (f b) do.
            for_i. i. maxiter do.
              c =. (a + b) % 2
              fc =. f c
              
              if. tol > | fc do.
                c ; i ; fc return.
              end.
              
              if. 0 > (f a) * fc do.
                b =. c
              else.
                a =. c
              end.
              
              if. tol > | b - a do.
                c ; i ; fc return.
              end.
            end.
            
            (a + b) % 2
          else.
            'No sign change in interval' ; 0 ; 0
          end.
        )
        
        result =. bisect ${a} ; ${b} ; ${tolerance} ; ${maxIter}
        0 {:: result
      `;
      
      return await this.interpreter.evaluate(jCode);
    }
  
    async secantMethod(funcDef, x0, x1, tolerance, maxIter) {
      const jCode = `
        ${funcDef}
        
        NB. Secant method
        secant =: 3 : 0
          'x0 x1 tol maxiter' =. y
          
          for_i. i. maxiter do.
            f0 =. f x0
            f1 =. f x1
            
            if. tol > | f1 do.
              x1 ; i ; f1 return.
            end.
            
            NB. Check for parallel lines
            if. tol > | f1 - f0 do.
              'Parallel lines' ; i ; f1 return.
            end.
            
            NB. Secant step
            x2 =. x1 - f1 * (x1 - x0) % (f1 - f0)
            
            if. tol > | x2 - x1 do.
              x2 ; i ; (f x2) return.
            end.
            
            x0 =. x1
            x1 =. x2
          end.
          
          x1 ; maxiter ; (f x1)
        )
        
        result =. secant ${x0} ; ${x1} ; ${tolerance} ; ${maxIter}
        0 {:: result
      `;
      
      return await this.interpreter.evaluate(jCode);
    }
  
    async brentMethod(funcDef, options) {
      const { a = -10, b = 10, tolerance = 1e-10, maxIter = 100 } = options;
      
      const jCode = `
        ${funcDef}
        
        NB. Brent's method (combination of bisection, secant, and inverse quadratic)
        brent =: 3 : 0
          'a b tol maxiter' =. y
          
          fa =. f a
          fb =. f b
          
          NB. Ensure f(a) * f(b) < 0
          if. 0 <: fa * fb do.
            'No sign change' ; 0 ; 0 return.
          end.
          
          NB. Ensure |f(a)| < |f(b)|
          if. (| fa) > | fb do.
            't' =. a
            a =. b
            b =. t
            't' =. fa
            fa =. fb
            fb =. t
          end.
          
          c =. a
          fc =. fa
          mflag =. 1
          
          for_i. i. maxiter do.
            if. (fa ~: fc) *. (fb ~: fc) do.
              NB. Inverse quadratic interpolation
              s =. (a * fb * fc) % ((fa - fb) * (fa - fc))
              s =. s + (b * fa * fc) % ((fb - fa) * (fb - fc))
              s =. s + (c * fa * fb) % ((fc - fa) * (fc - fb))
            else.
              NB. Secant method
              s =. b - fb * (b - a) % (fb - fa)
            end.
            
            NB. Conditions for bisection
            tmp =. (3 * a + b) % 4
            if. -. ((s > tmp <. b) *. (s < tmp >. b)) do.
              s =. (a + b) % 2
              mflag =. 1
            elseif. mflag *. ((| s - b) >: (| b - c) % 2) do.
              s =. (a + b) % 2
              mflag =. 1
            elseif. (-. mflag) *. ((| s - b) >: (| c - d) % 2) do.
              s =. (a + b) % 2
              mflag =. 1
            else.
              mflag =. 0
            end.
            
            fs =. f s
            d =. c
            c =. b
            fc =. fb
            
            if. (fa * fs) < 0 do.
              b =. s
              fb =. fs
            else.
              a =. s
              fa =. fs
            end.
            
            NB. Ensure |f(a)| < |f(b)|
            if. (| fa) > | fb do.
              't' =. a
              a =. b
              b =. t
              't' =. fa
              fa =. fb
              fb =. t
            end.
            
            if. tol > | fb do.
              b ; i ; fb return.
            end.
            
            if. tol > | b - a do.
              b ; i ; fb return.
            end.
          end.
          
          b ; maxiter ; fb
        )
        
        result =. brent ${a} ; ${b} ; ${tolerance} ; ${maxIter}
        0 {:: result
      `;
      
      return await this.interpreter.evaluate(jCode);
    }
  
    async autoSolve(funcDef, equation, options) {
      // Try to find all roots using various methods
      const roots = new Set();
      
      // First, try to find critical points
      const criticalPoints = await this.findCriticalPoints(funcDef, options);
      
      // Search intervals around critical points
      for (const point of criticalPoints) {
        try {
          const root = await this.newtonRaphson(funcDef, point, options.tolerance || 1e-10, 50);
          if (typeof root === 'number' && !isNaN(root)) {
            roots.add(Math.round(root * 1e10) / 1e10); // Round to avoid duplicates
          }
        } catch (e) {
          // Continue with other points
        }
      }
      
      // Grid search for additional roots
      const gridRoots = await this.gridSearch(funcDef, options);
      gridRoots.forEach(root => roots.add(Math.round(root * 1e10) / 1e10));
      
      return Array.from(roots).sort((a, b) => a - b);
    }
  
    async findCriticalPoints(funcDef, options) {
      const { xmin = -10, xmax = 10, npoints = 100 } = options;
      
      const jCode = `
        ${funcDef}
        
        NB. Find critical points and sign changes
        xmin =. ${xmin}
        xmax =. ${xmax}
        n =. ${npoints}
        
        x =. xmin + (xmax - xmin) * (i. n) % <: n
        y =. f"0 x
        
        NB. Find sign changes
        signs =. * y
        changes =. }. signs ~: }: signs
        indices =. I. changes
        
        NB. Critical points are between sign changes
        critical =. ((indices {:: x) + (>: indices {:: x)) % 2
        
        NB. Add endpoints and some random points
        critical =. critical , xmin , xmax , (xmin + (xmax - xmin) * ? 5 # 0)
        
        critical
      `;
      
      const points = await this.interpreter.evaluate(jCode);
      return Array.isArray(points) ? points : [points];
    }
  
    async gridSearch(funcDef, options) {
      const { xmin = -10, xmax = 10, gridSize = 20 } = options;
      
      const jCode = `
        ${funcDef}
        
        NB. Grid search for roots
        roots =. 0 $ 0
        
        xmin =. ${xmin}
        xmax =. ${xmax}
        n =. ${gridSize}
        
        for_i. i. <: n do.
          a =. xmin + (xmax - xmin) * i % n
          b =. xmin + (xmax - xmin) * (>: i) % n
          
          if. 0 > (f a) * (f b) do.
            NB. Root in interval, use bisection
            root =. 0 {:: bisect a ; b ; 1e-10 ; 50
            roots =. roots , root
          end.
        end.
        
        ~. roots  NB. Unique roots
      `;
      
      const roots = await this.interpreter.evaluate(jCode);
      return Array.isArray(roots) ? roots : [roots];
    }
  
    // Systems of nonlinear equations
    async solveSystem(equations, options = {}) {
      const { method = 'newton', initial = null, tolerance = 1e-10, maxIter = 100 } = options;
      
      const n = equations.length;
      const variables = this.extractSystemVariables(equations);
      
      if (variables.length !== n) {
        throw new Error(`System has ${n} equations but ${variables.length} variables`);
      }
      
      const x0 = initial || new Array(n).fill(0);
      
      const jCode = `
        NB. System of nonlinear equations
        ${this.systemToFunctions(equations, variables)}
        
        NB. Newton's method for systems
        newton_system =: 3 : 0
          'x0 tol maxiter' =. y
          x =. x0
          
          for_i. i. maxiter do.
            F =. system x
            
            if. tol > >./ | F do.
              x ; i ; F return.
            end.
            
            J =. jacobian x
            
            NB. Solve J * dx = -F
            dx =. -F %. J
            
            x =. x + dx
            
            if. tol > >./ | dx do.
              x ; i ; (system x) return.
            end.
          end.
          
          x ; maxiter ; (system x)
        )
        
        result =. newton_system (${x0.join(' ')}) ; ${tolerance} ; ${maxIter}
        0 {:: result
      `;
      
      const solution = await this.interpreter.evaluate(jCode);
      
      const solutionMap = {};
      variables.forEach((v, i) => {
        solutionMap[v] = solution[i];
      });
      
      return {
        type: 'system-solution',
        equations: equations.map(eq => eq.original),
        variables: variables,
        solutions: solutionMap,
        method: 'newton-system'
      };
    }
  
    extractSystemVariables(equations) {
      const vars = new Set();
      equations.forEach(eq => {
        eq.variables.forEach(v => vars.add(v));
      });
      return Array.from(vars).sort();
    }
  
    systemToFunctions(equations, variables) {
      let code = 'NB. System functions\n';
      
      equations.forEach((eq, i) => {
        code += `f${i} =: 3 : 0\n`;
        variables.forEach((v, j) => {
          code += `  ${v} =. ${j} {:: y\n`;
        });
        code += `  (${eq.left.original}) - (${eq.right.original})\n)\n\n`;
      });
      
      code += 'system =: 3 : 0\n';
      code += '  ' + equations.map((_, i) => `(f${i} y)`).join(' ; ') + '\n';
      code += ')\n\n';
      
      code += 'NB. Jacobian matrix\n';
      code += 'jacobian =: 3 : 0\n';
      code += '  h =. 1e-8\n';
      code += '  n =. # y\n';
      code += '  J =. (n , n) $ 0\n';
      code += '  F0 =. system y\n';
      code += '  for_j. i. n do.\n';
      code += '    y1 =. y\n';
      code += '    y1 =. ((j {:: y) + h) j} y1\n';
      code += '    F1 =. system y1\n';
      code += '    J =. ((F1 - F0) % h) j}"1 J\n';
      code += '  end.\n';
      code += '  J\n';
      code += ')\n';
      
      return code;
    }
  }
  
  module.exports = NonlinearSolver;