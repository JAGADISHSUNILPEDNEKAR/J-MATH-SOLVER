# J-based Mathematical Problem Solver

An interactive mathematical problem solver leveraging the J programming language's concise vectorized operations for solving algebraic equations, computing statistics, and simulating mathematical models.

## Features

### 1. **Algebraic Equation Solver**
- Solve single and systems of linear/nonlinear equations
- Polynomial operations (factoring, expansion, roots)
- Symbolic simplification and manipulation
- Calculus operations (derivatives, integrals, limits)

### 2. **Statistical Computation Module**
- Descriptive statistics (mean, median, mode, variance, etc.)
- Inferential statistics (t-tests, ANOVA, regression)
- Distribution functions (normal, binomial, Poisson, etc.)
- Data import/export (CSV, JSON)

### 3. **Mathematical Modeling & Simulation**
- Linear algebra operations (matrix multiplication, eigenvalues, SVD)
- Differential equations (ODE/PDE solvers)
- Monte Carlo simulations
- Time series analysis
- Optimization algorithms

### 4. **Interfaces**
- Command-Line Interface (CLI)
- Interactive REPL mode
- API for programmatic access
- Jupyter-style notebook support (planned)

## Installation

```bash
# Clone the repository
git clone https://github.com/yourusername/j-math-solver.git
cd j-math-solver

# Install dependencies
npm install

# Install J interpreter (required)
# Visit https://www.jsoftware.com/ to download and install J
```

## Usage

### Command Line Interface

```bash
# Solve an equation
j-math solve "x^2 + 2*x - 3 = 0"

# Calculate statistics
j-math stats "[1, 2, 3, 4, 5]" --operation mean

# Execute J code
j-math exec "mean =: +/ % #" -f

# Interactive mode
j-math interactive
```

### API Usage

```javascript
const solver = require('j-math-solver');

// Solve equation
const result = await solver.solve('x^2 - 4 = 0');
console.log(result.solutions); // [-2, 2]

// Statistics
const stats = await solver.solve('mean [1, 2, 3, 4, 5]');
console.log(stats.result); // 3

// Matrix operations
const matrix = await solver.solve('[[1,2],[3,4]] * [[5,6],[7,8]]');
console.log(matrix.result); // [[19, 22], [43, 50]]
```

### Examples

#### Algebra
```javascript
// Solve quadratic equation
solve("x^2 + 5*x + 6 = 0")
// Solutions: x = -2, x = -3

// Factor polynomial
factor("x^2 - 1")
// Result: (x + 1)(x - 1)

// Calculate derivative
derivative("x^3 + 2*x^2 - x + 1", "x")
// Result: 3*x^2 + 4*x - 1
```

#### Statistics
```javascript
// Summary statistics
summary([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
// Mean: 5.5, Median: 5.5, Std Dev: 2.87

// Linear regression
regression([1,2,3,4,5], [2,4,5,4,5])
// y = 0.9x + 1.5, R² = 0.801

// T-test
ttest([1,2,3,4,5], {mu: 3})
// t = 0, p-value = 1.0
```

#### Modeling
```javascript
// Matrix eigenvalues
eigenvalues([[1,2],[2,1]])
// λ₁ = 3, λ₂ = -1

// Solve ODE: y' = -2y, y(0) = 1
ode("y' = -2*y", {initial: 1, tEnd: 5})
// Numerical solution over time

// Monte Carlo simulation for π
montecarlo("pi", {samples: 10000})
// Estimate: 3.1416 ± 0.016
```

## Architecture

```
┌─────────────┐     ┌──────────────┐     ┌─────────────┐
│     CLI     │────▶│  Core Engine │────▶│J Interpreter│
└─────────────┘     └──────────────┘     └─────────────┘
                           │
                    ┌──────┴──────┐
                    │   Modules   │
                    ├─────────────┤
                    │  Algebra    │
                    │ Statistics  │
                    │  Modeling   │
                    └─────────────┘
```

## Configuration

Create a `.env` file for custom configuration:

```env
J_PATH=/path/to/j/interpreter
MAX_EXECUTION_TIME=30000
MEMORY_LIMIT=536870912
LOG_LEVEL=info
```

## Development

```bash
# Run tests
npm test

# Run in development mode
npm run dev

# Lint code
npm run lint

# Build documentation
npm run docs
```

## Performance

- Leverages J's highly optimized array operations
- Vectorized computations for large datasets
- Efficient memory usage through J's reference counting
- Parallel processing support for suitable operations

## Limitations

- Requires J interpreter installation
- Some symbolic operations are limited
- Complex number support is partial
- GPU acceleration not yet implemented

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

MIT License - see LICENSE file for details

## Acknowledgments

- J Software for the J programming language
- Contributors to the mathematical algorithms
- Open source community for inspiration

## Roadmap

- [ ] GPU acceleration for matrix operations
- [ ] Web-based interface
- [ ] Python bindings
- [ ] Additional statistical tests
- [ ] Symbolic algebra improvements
- [ ] Machine learning module
- [ ] Visualization capabilities
- [ ] Cloud deployment options