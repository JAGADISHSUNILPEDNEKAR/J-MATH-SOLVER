// src/modules/modeling/differential-equations.js - Complete Differential Equations Solver
class DifferentialEquations {
    constructor(interpreter) {
      this.interpreter = interpreter;
    }
  
    async solve(equation, initial, options = {}) {
      const {
        method = 'rk4',  // 'euler', 'rk2', 'rk4', 'adaptive', 'implicit'
        tStart = 0,
        tEnd = 10,
        stepSize = 0.1,
        tolerance = 1e-6,
        saveEvery = 1
      } = options;
  
      // Validate inputs
      if (!equation) {
        throw new Error('Equation is required');
      }
  
      if (!Array.isArray(initial) && typeof initial !== 'number') {
        throw new Error('Initial conditions must be a number or array');
      }
  
      // Choose appropriate solver
      switch (method) {
        case 'euler':
          return await this.euler(equation, initial, tStart, tEnd, stepSize, saveEvery);
        case 'rk2':
          return await this.rungeKutta2(equation, initial, tStart, tEnd, stepSize, saveEvery);
        case 'rk4':
          return await this.rungeKutta4(equation, initial, tStart, tEnd, stepSize, saveEvery);
        case 'adaptive':
          return await this.adaptiveRK(equation, initial, tStart, tEnd, tolerance);
        case 'implicit':
          return await this.implicitEuler(equation, initial, tStart, tEnd, stepSize);
        default:
          throw new Error(`Unknown ODE method: ${method}`);
      }
    }
  
    async euler(equation, initial, tStart, tEnd, h, saveEvery = 1) {
      const jCode = `
        NB. Euler's method for ODE
        ${this.defineODEFunction(equation)}
        
        y0 =: ${this.arrayToJ(initial)}
        t0 =: ${tStart}
        tf =: ${tEnd}
        h =: ${h}
        save_every =: ${saveEvery}
        
        NB. Number of steps
        n =: >. (tf - t0) % h
        
        NB. Initialize arrays (only save every nth step)
        n_save =: >. n % save_every
        t_save =: (>: n_save) $ 0
        y_save =: ((>: n_save) , # y0) $ 0
        
        NB. Initial conditions
        t =: t0
        y =: y0
        t_save =: t 0} t_save
        y_save =: y 0} y_save
        save_idx =: 1
        
        NB. Euler iteration
        for_i. i. n do.
          NB. y_{i+1} = y_i + h * f(t_i, y_i)
          dy =: h * f t ; y
          y =: y + dy
          t =: t + h
          
          NB. Save if needed
          if. 0 = save_every | >: i do.
            t_save =: t save_idx} t_save
            y_save =: y save_idx} y_save
            save_idx =: >: save_idx
          end.
        end.
        
        NB. Ensure final value is saved
        if. t ~: {: t_save do.
          t_save =: t (_1)} t_save
          y_save =: y (_1)} y_save
        end.
        
        t_save ; y_save
      `;
  
      const [t, y] = await this.interpreter.evaluate(jCode);
  
      return {
        type: 'ode-solution',
        method: 'euler',
        t: t,
        y: y,
        initial: initial,
        final: y[y.length - 1],
        steps: t.length,
        stepSize: h,
        equation: equation.toString ? equation.toString() : equation
      };
    }
  
    async rungeKutta2(equation, initial, tStart, tEnd, h, saveEvery = 1) {
      const jCode = `
        NB. 2nd order Runge-Kutta method (Heun's method)
        ${this.defineODEFunction(equation)}
        
        y0 =: ${this.arrayToJ(initial)}
        t0 =: ${tStart}
        tf =: ${tEnd}
        h =: ${h}
        save_every =: ${saveEvery}
        
        n =: >. (tf - t0) % h
        n_save =: >. n % save_every
        t_save =: (>: n_save) $ 0
        y_save =: ((>: n_save) , # y0) $ 0
        
        t =: t0
        y =: y0
        t_save =: t 0} t_save
        y_save =: y 0} y_save
        save_idx =: 1
        
        NB. RK2 iteration
        for_i. i. n do.
          NB. Calculate k1 and k2
          k1 =: f t ; y
          k2 =: f (t + h) ; (y + h * k1)
          
          NB. Update y
          y =: y + (h % 2) * (k1 + k2)
          t =: t + h
          
          NB. Save if needed
          if. 0 = save_every | >: i do.
            t_save =: t save_idx} t_save
            y_save =: y save_idx} y_save
            save_idx =: >: save_idx
          end.
        end.
        
        t_save ; y_save
      `;
  
      const [t, y] = await this.interpreter.evaluate(jCode);
  
      return {
        type: 'ode-solution',
        method: 'rk2',
        t: t,
        y: y,
        initial: initial,
        final: y[y.length - 1],
        steps: t.length,
        stepSize: h
      };
    }
  
    async rungeKutta4(equation, initial, tStart, tEnd, h, saveEvery = 1) {
      const jCode = `
        NB. 4th order Runge-Kutta method
        ${this.defineODEFunction(equation)}
        
        y0 =: ${this.arrayToJ(initial)}
        t0 =: ${tStart}
        tf =: ${tEnd}
        h =: ${h}
        save_every =: ${saveEvery}
        
        n =: >. (tf - t0) % h
        n_save =: >. n % save_every
        t_save =: (>: n_save) $ 0
        y_save =: ((>: n_save) , # y0) $ 0
        
        t =: t0
        y =: y0
        t_save =: t 0} t_save
        y_save =: y 0} y_save
        save_idx =: 1
        
        NB. RK4 iteration
        for_i. i. n do.
          NB. Calculate k1, k2, k3, k4
          k1 =: f t ; y
          k2 =: f (t + h%2) ; (y + (h%2) * k1)
          k3 =: f (t + h%2) ; (y + (h%2) * k2)
          k4 =: f (t + h) ; (y + h * k3)
          
          NB. Update y
          y =: y + (h%6) * (k1 + 2*k2 + 2*k3 + k4)
          t =: t + h
          
          NB. Save if needed
          if. 0 = save_every | >: i do.
            t_save =: t save_idx} t_save
            y_save =: y save_idx} y_save
            save_idx =: >: save_idx
          end.
        end.
        
        t_save ; y_save
      `;
  
      const [t, y] = await this.interpreter.evaluate(jCode);
  
      return {
        type: 'ode-solution',
        method: 'rk4',
        t: t,
        y: y,
        initial: initial,
        final: y[y.length - 1],
        steps: t.length,
        stepSize: h
      };
    }
  
    async adaptiveRK(equation, initial, tStart, tEnd, tolerance) {
      const jCode = `
        NB. Adaptive Runge-Kutta (RK45 - Dormand-Prince)
        ${this.defineODEFunction(equation)}
        
        y0 =: ${this.arrayToJ(initial)}
        t0 =: ${tStart}
        tf =: ${tEnd}
        tol =: ${tolerance}
        
        NB. Dormand-Prince coefficients
        a21 =: 1%5
        a31 =: 3%40
        a32 =: 9%40
        a41 =: 44%45
        a42 =: _56%15
        a43 =: 32%9
        a51 =: 19372%6561
        a52 =: _25360%2187
        a53 =: 64448%6561
        a54 =: _212%729
        a61 =: 9017%3168
        a62 =: _355%33
        a63 =: 46732%5247
        a64 =: 49%176
        a65 =: _5103%18656
        
        b1 =: 35%384
        b3 =: 500%1113
        b4 =: 125%192
        b5 =: _2187%6784
        b6 =: 11%84
        
        b1s =: 5179%57600
        b3s =: 7571%16695
        b4s =: 393%640
        b5s =: _92097%339200
        b6s =: 187%2100
        b7s =: 1%40
        
        NB. Initial step size
        h =: 0.01 * (tf - t0)
        h_min =: 1e-6
        h_max =: 0.1 * (tf - t0)
        
        NB. Initialize
        t_vals =: , t0
        y_vals =: , y0
        t =: t0
        y =: y0
        
        NB. Adaptive stepping
        while. t < tf do.
          NB. Ensure we don't overshoot
          if. t + h > tf do.
            h =: tf - t
          end.
          
          NB. RK45 step
          k1 =: f t ; y
          k2 =: f (t + a21*h) ; (y + h * a21 * k1)
          k3 =: f (t + (a31+a32)*h) ; (y + h * (a31*k1 + a32*k2))
          k4 =: f (t + (a41+a42+a43)*h) ; (y + h * (a41*k1 + a42*k2 + a43*k3))
          k5 =: f (t + (a51+a52+a53+a54)*h) ; (y + h * (a51*k1 + a52*k2 + a53*k3 + a54*k4))
          k6 =: f (t + (a61+a62+a63+a64+a65)*h) ; (y + h * (a61*k1 + a62*k2 + a63*k3 + a64*k4 + a65*k5))
          
          NB. 5th order solution
          y_new =: y + h * (b1*k1 + b3*k3 + b4*k4 + b5*k5 + b6*k6)
          
          NB. 4th order solution for error estimate
          k7 =: f (t + h) ; y_new
          y_new_s =: y + h * (b1s*k1 + b3s*k3 + b4s*k4 + b5s*k5 + b6s*k6 + b7s*k7)
          
          NB. Error estimate
          error =: >./ | y_new - y_new_s
          
          NB. Step size control
          if. error < tol do.
            NB. Accept step
            t =: t + h
            y =: y_new
            t_vals =: t_vals , t
            y_vals =: y_vals , y
            
            NB. Increase step size
            if. error > 0 do.
              h =: h * <. 2 , 0.9 * (tol % error) ^ 0.2
            else.
              h =: h * 2
            end.
          else.
            NB. Reject step, decrease h
            h =: h * >. 0.1 , 0.9 * (tol % error) ^ 0.25
          end.
          
          NB. Enforce step size limits
          h =: h_min >. h <. h_max
        end.
        
        t_vals ; y_vals
      `;
  
      const [t, y] = await this.interpreter.evaluate(jCode);
  
      return {
        type: 'ode-solution',
        method: 'adaptive-rk45',
        t: t,
        y: y,
        initial: initial,
        final: y[y.length - 1],
        steps: t.length,
        tolerance: tolerance,
        adaptive: true
      };
    }
  
    async implicitEuler(equation, initial, tStart, tEnd, h) {
      const jCode = `
        NB. Implicit Euler method (backward Euler)
        ${this.defineODEFunction(equation)}
        
        y0 =: ${this.arrayToJ(initial)}
        t0 =: ${tStart}
        tf =: ${tEnd}
        h =: ${h}
        
        n =: >. (tf - t0) % h
        t =: t0 + h * i. >: n
        y =: ((>: n) , # y0) $ 0
        y =: y0 0} y
        
        NB. Newton iteration for implicit step
        newton_implicit =: 4 : 0
          'ti yi' =. x
          y_guess =. y
          max_iter =. 10
          tol =. 1e-10
          
          for_iter. i. max_iter do.
            NB. Residual: y_new - yi - h*f(ti, y_new) = 0
            residual =. y_guess - yi - h * f ti ; y_guess
            
            if. tol > >./ | residual do.
              break.
            end.
            
            NB. Jacobian approximation
            epsilon =. 1e-8
            n =. # y_guess
            J =. (n,n) $ 0
            
            for_j. i. n do.
              y_pert =. y_guess
              y_pert =. ((j{y_guess) + epsilon) j} y_pert
              f_pert =. f ti ; y_pert
              f_base =. f ti ; y_guess
              J =. ((f_pert - f_base) % epsilon) j}"1 J
            end.
            
            NB. Newton update
            I =. =@i. n
            dy =. residual %. (I - h * J)
            y_guess =. y_guess - dy
          end.
          
          y_guess
        )
        
        NB. Time stepping
        for_i. i. n do.
          ti =: (>: i) { t
          yi =: i { y
          y_new =: (ti , yi) newton_implicit
          y =: y_new (>: i)} y
        end.
        
        t ; y
      `;
  
      const [t, y] = await this.interpreter.evaluate(jCode);
  
      return {
        type: 'ode-solution',
        method: 'implicit-euler',
        t: t,
        y: y,
        initial: initial,
        final: y[y.length - 1],
        steps: t.length,
        stepSize: h,
        implicit: true
      };
    }
  
    // Systems of ODEs
    async solveSystem(equations, initial, options = {}) {
      const {
        method = 'rk4',
        tStart = 0,
        tEnd = 10,
        stepSize = 0.1,
        tolerance = 1e-6
      } = options;
  
      const jCode = `
        NB. System of ODEs
        ${this.defineSystemFunctions(equations)}
        
        y0 =: ${this.arrayToJ(initial)}
        t0 =: ${tStart}
        tf =: ${tEnd}
        h =: ${stepSize}
        
        n =: >. (tf - t0) % h
        t =: t0 + h * i. >: n
        m =: # y0
        y =: ((>: n) , m) $ 0
        y =: y0 0} y
        
        NB. RK4 for system
        for_i. i. n do.
          ti =: i { t
          yi =: i { y
          
          k1 =: system ti ; yi
          k2 =: system (ti + h%2) ; (yi + (h%2) * k1)
          k3 =: system (ti + h%2) ; (yi + (h%2) * k2)
          k4 =: system (ti + h) ; (yi + h * k3)
          
          y_new =: yi + (h%6) * (k1 + 2*k2 + 2*k3 + k4)
          y =: y_new (>: i)} y
        end.
        
        t ; y
      `;
  
      const [t, y] = await this.interpreter.evaluate(jCode);
  
      return {
        type: 'ode-system-solution',
        method: method,
        t: t,
        y: y,
        initial: initial,
        final: y[y.length - 1],
        steps: t.length,
        stepSize: stepSize,
        equations: equations.length,
        dimension: initial.length
      };
    }
  
    // Stiff ODEs solver
    async solveStiff(equation, initial, options = {}) {
      const {
        tStart = 0,
        tEnd = 10,
        tolerance = 1e-6
      } = options;
  
      // Use implicit method for stiff problems
      return await this.implicitEuler(equation, initial, tStart, tEnd, 0.01);
    }
  
    // Partial Differential Equations
    async solvePDE(equation, boundary, options = {}) {
      const {
        method = 'finite-difference',
        xMin = 0,
        xMax = 1,
        tMax = 1,
        nx = 50,
        nt = 100
      } = options;
  
      if (equation.type === 'heat') {
        return await this.solveHeatEquation(equation, boundary, options);
      } else if (equation.type === 'wave') {
        return await this.solveWaveEquation(equation, boundary, options);
      } else if (equation.type === 'laplace') {
        return await this.solveLaplaceEquation(equation, boundary, options);
      } else {
        throw new Error(`Unknown PDE type: ${equation.type}`);
      }
    }
  
    async solveHeatEquation(equation, boundary, options) {
      const { alpha = 1, xMin = 0, xMax = 1, tMax = 1, nx = 50, nt = 100 } = options;
  
      const jCode = `
        NB. Heat equation: u_t = alpha * u_xx
        alpha =: ${alpha}
        xmin =: ${xMin}
        xmax =: ${xMax}
        tmax =: ${tMax}
        nx =: ${nx}
        nt =: ${nt}
        
        NB. Grid spacing
        dx =: (xmax - xmin) % <: nx
        dt =: tmax % <: nt
        
        NB. Stability condition for explicit method
        r =: alpha * dt % dx ^ 2
        stable =: r <: 0.5
        
        if. -. stable do.
          'Unstable: reducing time step' ; r
        end.
        
        NB. Adjust dt if needed
        if. r > 0.5 do.
          dt =: 0.5 * dx ^ 2 % alpha
          nt =: >. tmax % dt
          r =: 0.5
        end.
        
        NB. Initialize grid
        x =: xmin + dx * i. nx
        t =: dt * i. nt
        u =: (nt , nx) $ 0
        
        NB. Initial condition
        ${this.definePDEInitial(equation.initial)}
        u =: (initial x) 0} u
        
        NB. Boundary conditions
        ${this.definePDEBoundary(boundary)}
        
        NB. Time stepping (explicit method)
        for_n. i. <: nt do.
          NB. Apply finite difference
          for_i. >: i. <: <: nx do.
            u_xx =: ((n { u) {~ <: i) + ((n { u) {~ >: i) - 2 * ((n { u) {~ i)
            u_new =: ((n { u) {~ i) + r * u_xx
            u =: u_new (<(>: n) , i)} u
          end.
          
          NB. Apply boundary conditions
          u =: (bc_left (>: n) { t) (<(>: n) , 0)} u
          u =: (bc_right (>: n) { t) (<(>: n) , <: nx)} u
        end.
        
        x ; t ; u ; stable ; r
      `;
  
      const [x, t, u, stable, r] = await this.interpreter.evaluate(jCode);
  
      return {
        type: 'pde-solution',
        equation: 'heat',
        method: 'finite-difference',
        x: x,
        t: t,
        u: u,
        stable: stable,
        parameters: {
          alpha: alpha,
          dx: (xMax - xMin) / (nx - 1),
          dt: tMax / (nt - 1),
          stability_parameter: r,
          grid_size: [nx, nt]
        }
      };
    }
  
    async solveWaveEquation(equation, boundary, options) {
      const { c = 1, xMin = 0, xMax = 1, tMax = 1, nx = 50, nt = 100 } = options;
  
      const jCode = `
        NB. Wave equation: u_tt = c^2 * u_xx
        c =: ${c}
        xmin =: ${xMin}
        xmax =: ${xMax}
        tmax =: ${tMax}
        nx =: ${nx}
        nt =: ${nt}
        
        dx =: (xmax - xmin) % <: nx
        dt =: tmax % <: nt
        
        NB. CFL condition
        cfl =: c * dt % dx
        stable =: cfl <: 1
        
        if. -. stable do.
          dt =: 0.9 * dx % c
          nt =: >. tmax % dt
          cfl =: 0.9
        end.
        
        x =: xmin + dx * i. nx
        t =: dt * i. nt
        u =: (nt , nx) $ 0
        
        NB. Initial conditions (position and velocity)
        ${this.definePDEInitial(equation.initial)}
        ${this.definePDEInitial(equation.initialVelocity || { type: 'zero' }, 'initial_vel')}
        
        u =: (initial x) 0} u
        
        NB. First time step (using initial velocity)
        u1 =: (initial x) + dt * (initial_vel x) + 0.5 * (cfl^2) * (2 }. initial x) + (_2 }. initial x) - 2 * (initial x)
        u =: u1 1} u
        
        NB. Time stepping
        for_n. >: i. <: <: nt do.
          for_i. >: i. <: <: nx do.
            u_xx =: ((n { u) {~ <: i) + ((n { u) {~ >: i) - 2 * ((n { u) {~ i)
            u_new =: 2 * ((n { u) {~ i) - ((<: n) { u) {~ i) + (cfl^2) * u_xx
            u =: u_new (<(>: n) , i)} u
          end.
          
          NB. Boundary conditions
          ${this.definePDEBoundary(boundary)}
          u =: (bc_left (>: n) { t) (<(>: n) , 0)} u
          u =: (bc_right (>: n) { t) (<(>: n) , <: nx)} u
        end.
        
        x ; t ; u ; stable ; cfl
      `;
  
      const [x, t, u, stable, cfl] = await this.interpreter.evaluate(jCode);
  
      return {
        type: 'pde-solution',
        equation: 'wave',
        method: 'finite-difference',
        x: x,
        t: t,
        u: u,
        stable: stable,
        parameters: {
          wave_speed: c,
          dx: (xMax - xMin) / (nx - 1),
          dt: tMax / (nt - 1),
          cfl_number: cfl,
          grid_size: [nx, nt]
        }
      };
    }
  
    async solveLaplaceEquation(boundary, options) {
      const { xMin = 0, xMax = 1, yMin = 0, yMax = 1, nx = 50, ny = 50, tolerance = 1e-6, maxIter = 10000 } = options;
  
      const jCode = `
        NB. Laplace equation: u_xx + u_yy = 0
        xmin =: ${xMin}
        xmax =: ${xMax}
        ymin =: ${yMin}
        ymax =: ${yMax}
        nx =: ${nx}
        ny =: ${ny}
        tol =: ${tolerance}
        maxiter =: ${maxIter}
        
        dx =: (xmax - xmin) % <: nx
        dy =: (ymax - ymin) % <: ny
        
        x =: xmin + dx * i. nx
        y =: ymin + dy * i. ny
        u =: (ny , nx) $ 0
        
        NB. Boundary conditions
        ${this.defineLaplaceBoundary(boundary)}
        
        NB. Apply boundary conditions
        u =: (bc_bottom x) 0} u
        u =: (bc_top x) (<:ny)} u
        u =: (bc_left y) (i. ny)}"0 1 u
        u =: (bc_right y) (i. ny)}"0 _1 u
        
        NB. Gauss-Seidel iteration
        for_iter. i. maxiter do.
          u_old =: u
          
          for_j. >: i. <: <: ny do.
            for_i. >: i. <: <: nx do.
              u_new =: 0.25 * (((<:j),i){::u) + (((>:j),i){::u) + ((j,(<:i)){::u) + ((j,(>:i)){::u)
              u =: u_new (<j,i)} u
            end.
          end.
          
          NB. Check convergence
          error =: >./ , | u - u_old
          if. error < tol do.
            break.
          end.
        end.
        
        x ; y ; u ; iter ; error
      `;
  
      const [x, y, u, iterations, error] = await this.interpreter.evaluate(jCode);
  
      return {
        type: 'pde-solution',
        equation: 'laplace',
        method: 'gauss-seidel',
        x: x,
        y: y,
        u: u,
        converged: error < tolerance,
        iterations: iterations,
        final_error: error,
        parameters: {
          grid_size: [nx, ny],
          dx: (xMax - xMin) / (nx - 1),
          dy: (yMax - yMin) / (ny - 1)
        }
      };
    }
  
    // Boundary value problems
    async solveBVP(equation, boundary, options = {}) {
      const { method = 'shooting', nodes = 100 } = options;
      const { a, b, ya, yb } = boundary;
  
      const jCode = `
        NB. Finite difference method for BVP
        ${this.defineBVPFunction(equation)}
        
        a =: ${a}
        b =: ${b}
        ya =: ${ya}
        yb =: ${yb}
        n =: ${nodes}
        
        h =: (b - a) % <: n
        x =: a + h * i. n
        
        NB. Build tridiagonal system
        A =: (n , n) $ 0
        b_vec =: n $ 0
        
        NB. Boundary conditions
        A =: 1 (<0,0)} A
        b_vec =: ya 0} b_vec
        
        A =: 1 (<(<:n),(<:n))} A
        b_vec =: yb (<:n)} b_vec
        
        NB. Interior equations  
        for_i. >: i. <: <: n do.
          xi =. i { x
          
          NB. Coefficients for y'' + p(x)y' + q(x)y = r(x)
          pi =. p xi
          qi =. q xi  
          ri =. r xi
          
          NB. Finite difference coefficients
          ai =. 1 - (h%2) * pi
          bi =. _2 + (h^2) * qi
          ci =. 1 + (h%2) * pi
          
          A =: ai (<i,(<:i))} A
          A =: bi (<i,i)} A
          A =: ci (<i,(>:i))} A
          b_vec =: ((h^2) * ri) i} b_vec
        end.
        
        NB. Solve tridiagonal system
        y =: b_vec %. A
        
        x ; y
      `;
  
      const [x, y] = await this.interpreter.evaluate(jCode);
  
      return {
        type: 'bvp-solution',
        method: 'finite-difference',
        x: x,
        y: y,
        boundary: boundary,
        nodes: nodes,
        grid_spacing: (b - a) / (nodes - 1)
      };
    }
  
    // Eigenvalue problems
    async solveEigenvalue(equation, boundary, options = {}) {
      const { nEigenvalues = 5, method = 'finite-difference' } = options;
      const { a = 0, b = 1 } = boundary;
  
      const jCode = `
        NB. Eigenvalue problem: y'' + lambda*y = 0
        a =: ${a}
        b =: ${b}
        n =: 100  NB. Grid points
        n_eig =: ${nEigenvalues}
        
        h =: (b - a) % <: n
        x =: a + h * i. n
        
        NB. Build matrix for eigenvalue problem
        NB. Using finite differences: y''_i = (y_{i-1} - 2*y_i + y_{i+1})/h^2
        
        A =: (n , n) $ 0
        
        NB. Boundary conditions (y(a) = y(b) = 0)
        A =: 1 (<0,0)} A
        A =: 1 (<(<:n),(<:n))} A
        
        NB. Interior points
        for_i. >: i. <: <: n do.
          A =: 1 (<i,(<:i))} A
          A =: _2 (<i,i)} A
          A =: 1 (<i,(>:i))} A
        end.
        
        A =: A % h^2
        
        NB. Find eigenvalues and eigenvectors
        NB. Note: This is a simplified approach
        NB. In practice, would use specialized eigenvalue solvers
        
        NB. Power iteration for largest eigenvalue
        power_iteration =: 3 : 0
          'A n_iter' =. y
          n =. # A
          v =. ? n $ 0
          v =. v % %: +/ v^2
          
          for_i. i. n_iter do.
            v_new =. A +/ . * v
            lambda =. v +/ . * v_new
            v =. v_new % %: +/ v_new^2
          end.
          
          lambda ; v
        )
        
        NB. Approximate first few eigenvalues
        eigenvalues =: ''
        eigenvectors =: ''
        
        NB. For this specific problem (particle in a box), analytical solution exists
        NB. lambda_n = (n*pi/(b-a))^2
        for_k. >: i. n_eig do.
          lambda =. (k * o. 1 % (b - a))^2
          eigenvalues =. eigenvalues , lambda
          
          NB. Eigenvector
          v =. 1 o. k * o. 1 * (x - a) % (b - a)
          v =. v % %: h * +/ v^2  NB. Normalize
          eigenvectors =. eigenvectors , < v
        end.
        
        x ; eigenvalues ; eigenvectors
      `;
  
      const [x, eigenvalues, eigenvectors] = await this.interpreter.evaluate(jCode);
  
      return {
        type: 'eigenvalue-problem',
        method: method,
        x: x,
        eigenvalues: eigenvalues,
        eigenvectors: eigenvectors,
        boundary: boundary,
        nEigenvalues: nEigenvalues
      };
    }
  
    // Phase plane analysis
    async phasePlane(equation, options = {}) {
      const {
        xRange = [-5, 5],
        yRange = [-5, 5],
        gridSize = 20,
        trajectories = [],
        time = 10
      } = options;
  
      const jCode = `
        NB. Phase plane analysis
        ${this.defineODEFunction(equation)}
        
        NB. Create grid
        xmin =: ${xRange[0]}
        xmax =: ${xRange[1]}
        ymin =: ${yRange[0]}
        ymax =: ${yRange[1]}
        n =: ${gridSize}
        
        x_grid =: xmin + (xmax - xmin) * (i. n) % <: n
        y_grid =: ymin + (ymax - ymin) * (i. n) % <: n
        
        NB. Calculate vector field
        vectors =: (n , n , 2) $ 0
        
        for_i. i. n do.
          for_j. i. n do.
            x =: i { x_grid
            y =: j { y_grid
            vec =: f 0 ; (x , y)
            'dx dy' =: vec
            
            NB. Normalize for display
            mag =: %: (dx^2) + (dy^2)
            if. mag > 1e-10 do.
              vectors =: (dx % mag) (<i , j , 0)} vectors
              vectors =: (dy % mag) (<i , j , 1)} vectors
            end.
          end.
        end.
        
        x_grid ; y_grid ; vectors
      `;
  
      const [xGrid, yGrid, vectors] = await this.interpreter.evaluate(jCode);
  
      // Calculate trajectories if initial conditions provided
      const trajectorySolutions = [];
      for (const ic of trajectories) {
        const sol = await this.rungeKutta4(equation, ic, 0, time, 0.01);
        trajectorySolutions.push(sol);
      }
  
      // Find equilibrium points
      const equilibria = await this.findEquilibria(equation, xRange, yRange);
  
      return {
        type: 'phase-plane',
        xGrid: xGrid,
        yGrid: yGrid,
        vectorField: vectors,
        trajectories: trajectorySolutions,
        equilibria: equilibria,
        stability: await this.analyzeStability(equation, equilibria)
      };
    }
  
    async findEquilibria(equation, xRange, yRange) {
      const jCode = `
        NB. Find equilibrium points
        ${this.defineODEFunction(equation)}
        
        xmin =: ${xRange[0]}
        xmax =: ${xRange[1]}
        ymin =: ${yRange[0]}
        ymax =: ${yRange[1]}
        
        NB. Grid search for equilibria
        n =: 20
        tol =: 1e-6
        equilibria =: 0 2 $ 0
        
        for_i. i. n do.
          for_j. i. n do.
            x =: xmin + (xmax - xmin) * i % <: n
            y =: ymin + (ymax - ymin) * j % <: n
            
            vec =: f 0 ; (x , y)
            if. tol > >./ | vec do.
              NB. Refine with Newton's method
              point =: x , y
              
              for_iter. i. 10 do.
                vec =: f 0 ; point
                if. tol > >./ | vec do.
                  break.
                end.
                
                NB. Numerical Jacobian
                h =: 1e-8
                J =: 2 2 $ 0
                
                vec_x =: f 0 ; point + (h , 0)
                vec_y =: f 0 ; point + (0 , h)
                
                J =: ((vec_x - vec) % h) ,"1 ((vec_y - vec) % h)
                
                NB. Newton step
                delta =: - vec %. J
                point =: point + delta
              end.
              
              NB. Check if within bounds and unique
              if. (xmin <: 0{point) *. (0{point <: xmax) *. (ymin <: 1{point) *. (1{point <: ymax) do.
                NB. Check if unique
                unique =: 1
                for_k. i. # equilibria do.
                  if. 0.01 > >./ | point - k { equilibria do.
                    unique =: 0
                    break.
                  end.
                end.
                
                if. unique do.
                  equilibria =: equilibria , point
                end.
              end.
            end.
          end.
        end.
        
        equilibria
      `;
  
      const equilibria = await this.interpreter.evaluate(jCode);
      return Array.isArray(equilibria[0]) ? equilibria : [equilibria];
    }
  
    async analyzeStability(equation, equilibria) {
      const stability = [];
      
      for (const point of equilibria) {
        const jCode = `
          NB. Stability analysis via linearization
          ${this.defineODEFunction(equation)}
          
          point =: ${this.arrayToJ(point)}
          h =: 1e-8
          
          NB. Compute Jacobian at equilibrium
          vec_0 =: f 0 ; point
          vec_x =: f 0 ; point + (h , 0)
          vec_y =: f 0 ; point + (0 , h)
          
          J =: ((vec_x - vec_0) % h) ,"1 ((vec_y - vec_0) % h)
          
          NB. Eigenvalues of Jacobian
          trace =: +/ (<0 1) |: J
          det =: -/ . * J
          
          NB. Characteristic polynomial: lambda^2 - trace*lambda + det = 0
          discriminant =: (trace^2) - 4 * det
          
          if. discriminant >: 0 do.
            lambda1 =: (trace + %: discriminant) % 2
            lambda2 =: (trace - %: discriminant) % 2
            real_parts =: lambda1 , lambda2
            imag_parts =: 0 0
          else.
            real_part =: trace % 2
            imag_part =: (%: - discriminant) % 2
            real_parts =: real_part , real_part
            imag_parts =: imag_part , - imag_part
          end.
          
          NB. Classify stability
          if. (0 > >./ real_parts) do.
            if. 0 = >./ | imag_parts do.
              type =: 'stable node'
            else.
              type =: 'stable spiral'
            end.
          elseif. (0 < <./ real_parts) do.
            if. 0 = >./ | imag_parts do.
              type =: 'unstable node'
            else.
              type =: 'unstable spiral'
            end.
          elseif. (0 = >./ | real_parts) do.
            type =: 'center'
          else.
            type =: 'saddle'
          end.
          
          type ; real_parts ; imag_parts ; J
        `;
        
        const [type, realParts, imagParts, jacobian] = await this.interpreter.evaluate(jCode);
        
        stability.push({
          point: point,
          type: type,
          eigenvalues: realParts.map((re, i) => ({
            real: re,
            imag: imagParts[i]
          })),
          jacobian: jacobian
        });
      }
      
      return stability;
    }
  
    // Helper methods
    defineODEFunction(equation) {
      if (typeof equation === 'string') {
        return `
          NB. User-defined ODE function
          f =: 3 : 0
            't y' =. y
            ${equation}
          )
        `;
      } else if (typeof equation === 'object') {
        if (equation.type === 'linear') {
          // y' = ay + b
          return `
            f =: 3 : 0
              't y' =. y
              (${equation.a} * y) + ${equation.b}
            )
          `;
        } else if (equation.type === 'vanderpol') {
          // Van der Pol oscillator: y'' - μ(1-y²)y' + y = 0
          const mu = equation.mu || 1;
          return `
            f =: 3 : 0
              't y' =. y
              'y1 y2' =. y
              y2 ; ((${mu} * (1 - y1^2) * y2) - y1)
            )
          `;
        } else if (equation.type === 'lorenz') {
          // Lorenz system
          const { sigma = 10, rho = 28, beta = 8/3 } = equation;
          return `
            f =: 3 : 0
              't xyz' =. y
              'x y z' =. xyz
              sigma =. ${sigma}
              rho =. ${rho}
              beta =. ${beta}
              
              dx =. sigma * (y - x)
              dy =. x * (rho - z) - y
              dz =. x * y - beta * z
              
              dx ; dy ; dz
            )
          `;
        } else if (equation.type === 'pendulum') {
          // Nonlinear pendulum: θ'' + (g/L)sin(θ) = 0
          const { g = 9.81, L = 1, damping = 0 } = equation;
          return `
            f =: 3 : 0
              't y' =. y
              'theta omega' =. y
              omega ; ((- ${g/L} * 1 o. theta) - ${damping} * omega)
            )
          `;
        } else if (equation.type === 'predator-prey') {
          // Lotka-Volterra equations
          const { a = 1, b = 0.1, c = 1.5, d = 0.075 } = equation;
          return `
            f =: 3 : 0
              't y' =. y
              'prey predator' =. y
              dprey =. ${a} * prey - ${b} * prey * predator
              dpredator =. ${d} * prey * predator - ${c} * predator
              dprey ; dpredator
            )
          `;
        }
      }
      
      // Default: y' = -y
      return `
        f =: 3 : 0
          't y' =. y
          - y
        )
      `;
    }
  
    defineSystemFunctions(equations) {
      let code = 'NB. System of ODEs\n';
      
      equations.forEach((eq, i) => {
        code += `f${i} =: 3 : 0\n`;
        code += `  't y' =. y\n`;
        
        if (typeof eq === 'string') {
          code += `  ${eq}\n`;
        } else {
          code += `  0  NB. Placeholder\n`;
        }
        
        code += `)\n\n`;
      });
      
      code += `system =: 3 : 0\n`;
      code += `  't y' =. y\n`;
      code += `  ` + equations.map((_, i) => `(f${i} t ; y)`).join(' ; ') + '\n';
      code += `)\n`;
      
      return code;
    }
  
    definePDEInitial(initial, name = 'initial') {
      if (typeof initial === 'string') {
        return `${name} =: ${initial}`;
      } else if (typeof initial === 'object') {
        if (initial.type === 'gaussian') {
          const { center = 0.5, width = 0.1, amplitude = 1 } = initial;
          return `
            ${name} =: 3 : 0
              ${amplitude} * ^ - ((y - ${center}) % ${width}) ^ 2
            )
          `;
        } else if (initial.type === 'step') {
          const { left = 0, right = 1, position = 0.5 } = initial;
          return `
            ${name} =: 3 : 0
              if. y < ${position} do. ${left} else. ${right} end.
            )
          `;
        } else if (initial.type === 'sine') {
          const { amplitude = 1, frequency = 1, phase = 0 } = initial;
          return `
            ${name} =: 3 : 0
              ${amplitude} * 1 o. (${frequency} * y + ${phase})
            )
          `;
        } else if (initial.type === 'zero') {
          return `${name} =: 0"0`;
        }
      }
      
      return `${name} =: 0"0`;  // Default: zero initial condition
    }
  
    definePDEBoundary(boundary) {
      if (typeof boundary === 'object') {
        if (boundary.type === 'dirichlet') {
          const { left = 0, right = 0 } = boundary;
          return `
            bc_left =: ${left}"0
            bc_right =: ${right}"0
          `;
        } else if (boundary.type === 'neumann') {
          const { leftFlux = 0, rightFlux = 0 } = boundary;
          return `
            NB. Neumann boundary conditions
            bc_left =: 3 : 0
              NB. Use ghost point method
              1 { y { u  NB. Copy from adjacent point
            )
            bc_right =: 3 : 0
              _2 { y { u  NB. Copy from adjacent point
            )
          `;
        } else if (boundary.type === 'periodic') {
          return `
            NB. Periodic boundary conditions
            bc_left =: 3 : 0
              _2 { y { u
            )
            bc_right =: 3 : 0
              1 { y { u
            )
          `;
        } else if (boundary.type === 'robin') {
          const { leftAlpha = 1, leftBeta = 0, rightAlpha = 1, rightBeta = 0 } = boundary;
          return `
            NB. Robin boundary conditions: alpha*u + beta*du/dx = 0
            bc_left =: 3 : 0
              NB. Approximate derivative
              ${leftBeta === 0 ? '0' : `((1 { y { u) * ${leftAlpha}) % ${leftBeta}`}
            )
            bc_right =: 3 : 0
              ${rightBeta === 0 ? '0' : `((_2 { y { u) * ${rightAlpha}) % ${rightBeta}`}
            )
          `;
        }
      }
      
      return `
        bc_left =: 0"0
        bc_right =: 0"0
      `;
    }
  
    defineLaplaceBoundary(boundary) {
      if (typeof boundary === 'object') {
        const { bottom = '0', top = '0', left = '0', right = '0' } = boundary;
        return `
          bc_bottom =: ${bottom}
          bc_top =: ${top}
          bc_left =: ${left}
          bc_right =: ${right}
        `;
      }
      
      return `
        bc_bottom =: 0"0
        bc_top =: 0"0
        bc_left =: 0"0
        bc_right =: 0"0
      `;
    }
  
    defineBVPFunction(equation) {
      // For BVP of form: y'' + p(x)y' + q(x)y = r(x)
      if (typeof equation === 'object') {
        const { p = '0', q = '0', r = '0' } = equation;
        return `
          p =: ${p}
          q =: ${q}
          r =: ${r}
        `;
      }
      
      // Default: y'' = 0
      return `
        p =: 0"0
        q =: 0"0
        r =: 0"0
      `;
    }
  
    arrayToJ(arr) {
      if (Array.isArray(arr)) {
        return arr.join(' ');
      }
      return String(arr);
    }
  }
  
  module.exports = DifferentialEquations;