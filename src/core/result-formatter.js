// src/core/result-formatter.js - Result Formatting
const chalk = require('chalk');

class ResultFormatter {
  constructor(options = {}) {
    this.options = {
      precision: 6,
      scientific: false,
      color: true,
      ...options
    };
  }

  format(result, format = 'text') {
    switch (format.toLowerCase()) {
      case 'text':
        return this.formatText(result);
      case 'latex':
        return this.formatLatex(result);
      case 'json':
        return this.formatJSON(result);
      case 'html':
        return this.formatHTML(result);
      case 'markdown':
        return this.formatMarkdown(result);
      default:
        return this.formatText(result);
    }
  }

  formatText(result) {
    if (result === null || result === undefined) {
      return 'No result';
    }

    if (typeof result === 'number') {
      return this.formatNumber(result);
    }

    if (Array.isArray(result)) {
      if (Array.isArray(result[0])) {
        // Matrix
        return this.formatMatrix(result);
      } else {
        // Vector
        return this.formatVector(result);
      }
    }

    if (typeof result === 'object') {
      if (result.type) {
        return this.formatTypedResult(result);
      }
      return this.formatObject(result);
    }

    return String(result);
  }

  formatNumber(num) {
    if (this.options.scientific && Math.abs(num) > 1e6) {
      return num.toExponential(this.options.precision);
    }
    
    if (Number.isInteger(num)) {
      return num.toString();
    }
    
    return num.toFixed(this.options.precision).replace(/\.?0+$/, '');
  }

  formatVector(vector) {
    const formatted = vector.map(v => this.formatNumber(v));
    
    if (this.options.color) {
      return chalk.cyan('[') + formatted.join(', ') + chalk.cyan(']');
    }
    
    return '[' + formatted.join(', ') + ']';
  }

  formatMatrix(matrix) {
    const rows = matrix.map(row => 
      row.map(v => this.formatNumber(v))
    );
    
    // Calculate column widths
    const cols = matrix[0].length;
    const widths = [];
    for (let j = 0; j < cols; j++) {
      let maxWidth = 0;
      for (let i = 0; i < rows.length; i++) {
        maxWidth = Math.max(maxWidth, rows[i][j].length);
      }
      widths.push(maxWidth);
    }
    
    // Format with alignment
    let result = '';
    for (let i = 0; i < rows.length; i++) {
      if (i === 0 && this.options.color) result += chalk.cyan('⎡ ');
      else if (i === 0) result += '[ ';
      else if (i === rows.length - 1 && this.options.color) result += chalk.cyan('⎣ ');
      else if (i === rows.length - 1) result += '[ ';
      else if (this.options.color) result += chalk.cyan('⎢ ');
      else result += '| ';
      
      for (let j = 0; j < cols; j++) {
        result += rows[i][j].padStart(widths[j]);
        if (j < cols - 1) result += '  ';
      }
      
      if (i === 0 && this.options.color) result += chalk.cyan(' ⎤');
      else if (i === 0) result += ' ]';
      else if (i === rows.length - 1 && this.options.color) result += chalk.cyan(' ⎦');
      else if (i === rows.length - 1) result += ' ]';
      else if (this.options.color) result += chalk.cyan(' ⎥');
      else result += ' |';
      
      if (i < rows.length - 1) result += '\n';
    }
    
    return result;
  }

  formatObject(obj) {
    const lines = [];
    
    for (const [key, value] of Object.entries(obj)) {
      const formattedKey = this.options.color ? chalk.yellow(key) : key;
      const formattedValue = this.format(value, 'text');
      lines.push(`${formattedKey}: ${formattedValue}`);
    }
    
    return lines.join('\n');
  }

  formatTypedResult(result) {
    switch (result.type) {
      case 'equation-solution':
        return this.formatEquationSolution(result);
      case 'statistics':
        return this.formatStatistics(result);
      case 'polynomial':
        return this.formatPolynomial(result);
      case 'eigenvalues':
        return this.formatEigenvalues(result);
      case 'regression':
        return this.formatRegression(result);
      default:
        return this.formatObject(result);
    }
  }

  formatEquationSolution(result) {
    let output = '';
    
    if (result.equation) {
      output += `Equation: ${result.equation}\n`;
    }
    
    if (result.solutions) {
      output += 'Solutions:\n';
      result.solutions.forEach((sol, i) => {
        const varName = result.variable || 'x';
        output += `  ${varName}${i > 0 ? '_' + (i+1) : ''} = ${this.formatNumber(sol)}\n`;
      });
    }
    
    if (result.steps && result.steps.length > 0) {
      output += '\nSteps:\n';
      result.steps.forEach((step, i) => {
        output += `  ${i + 1}. ${step}\n`;
      });
    }
    
    return output.trim();
  }

  formatStatistics(result) {
    const stats = [];
    
    if (result.count !== undefined) {
      stats.push(`Count: ${result.count}`);
    }
    if (result.mean !== undefined) {
      stats.push(`Mean: ${this.formatNumber(result.mean)}`);
    }
    if (result.median !== undefined) {
      stats.push(`Median: ${this.formatNumber(result.median)}`);
    }
    if (result.mode !== undefined) {
      stats.push(`Mode: ${Array.isArray(result.mode) ? result.mode.join(', ') : result.mode}`);
    }
    if (result.variance !== undefined) {
      stats.push(`Variance: ${this.formatNumber(result.variance)}`);
    }
    if (result.stddev !== undefined) {
      stats.push(`Std Dev: ${this.formatNumber(result.stddev)}`);
    }
    if (result.min !== undefined) {
      stats.push(`Min: ${this.formatNumber(result.min)}`);
    }
    if (result.max !== undefined) {
      stats.push(`Max: ${this.formatNumber(result.max)}`);
    }
    if (result.quartiles) {
      stats.push(`Q1: ${this.formatNumber(result.quartiles.q1)}`);
      stats.push(`Q2: ${this.formatNumber(result.quartiles.q2)}`);
      stats.push(`Q3: ${this.formatNumber(result.quartiles.q3)}`);
    }
    
    return stats.join('\n');
  }

  formatPolynomial(result) {
    let output = '';
    
    if (result.expression) {
      output += `Polynomial: ${result.expression}\n`;
    }
    
    if (result.roots) {
      output += 'Roots:\n';
      result.roots.forEach((root, i) => {
        if (typeof root === 'object' && root.real !== undefined) {
          // Complex root
          const sign = root.imag >= 0 ? '+' : '-';
          output += `  x${i + 1} = ${this.formatNumber(root.real)} ${sign} ${this.formatNumber(Math.abs(root.imag))}i\n`;
        } else {
          output += `  x${i + 1} = ${this.formatNumber(root)}\n`;
        }
      });
    }
    
    if (result.factored) {
      output += `Factored form: ${result.factored}\n`;
    }
    
    return output.trim();
  }

  formatEigenvalues(result) {
    let output = 'Eigenvalues and Eigenvectors:\n';
    
    result.values.forEach((value, i) => {
      output += `\nλ${i + 1} = ${this.formatNumber(value)}\n`;
      if (result.vectors && result.vectors[i]) {
        output += `v${i + 1} = ${this.formatVector(result.vectors[i])}\n`;
      }
    });
    
    return output.trim();
  }

  formatRegression(result) {
    let output = `${result.type || 'Linear'} Regression Results:\n\n`;
    
    if (result.equation) {
      output += `Equation: ${result.equation}\n`;
    }
    
    if (result.coefficients) {
      output += '\nCoefficients:\n';
      Object.entries(result.coefficients).forEach(([name, value]) => {
        output += `  ${name}: ${this.formatNumber(value)}\n`;
      });
    }
    
    if (result.r2 !== undefined) {
      output += `\nR² = ${this.formatNumber(result.r2)}\n`;
    }
    
    if (result.rmse !== undefined) {
      output += `RMSE = ${this.formatNumber(result.rmse)}\n`;
    }
    
    return output.trim();
  }

  formatLatex(result) {
    if (typeof result === 'number') {
      return result.toString();
    }
    
    if (Array.isArray(result)) {
      if (Array.isArray(result[0])) {
        // Matrix
        const rows = result.map(row => row.join(' & ')).join(' \\\\ ');
        return `\\begin{pmatrix} ${rows} \\end{pmatrix}`;
      } else {
        // Vector
        return `\\begin{pmatrix} ${result.join(' \\\\ ')} \\end{pmatrix}`;
      }
    }
    
    if (typeof result === 'object' && result.type === 'equation-solution') {
      let latex = '';
      if (result.equation) {
        latex += result.equation + '\n';
      }
      if (result.solutions) {
        const varName = result.variable || 'x';
        result.solutions.forEach((sol, i) => {
          latex += `${varName}_{${i + 1}} = ${sol}\n`;
        });
      }
      return latex.trim();
    }
    
    return JSON.stringify(result);
  }

  formatJSON(result) {
    return JSON.stringify(result, null, 2);
  }

  formatHTML(result) {
    if (typeof result === 'number') {
      return `<span class="number">${this.formatNumber(result)}</span>`;
    }
    
    if (Array.isArray(result)) {
      if (Array.isArray(result[0])) {
        // Matrix
        let html = '<table class="matrix">';
        result.forEach(row => {
          html += '<tr>';
          row.forEach(cell => {
            html += `<td>${this.formatNumber(cell)}</td>`;
          });
          html += '</tr>';
        });
        html += '</table>';
        return html;
      } else {
        // Vector
        return `<span class="vector">[${result.map(v => this.formatNumber(v)).join(', ')}]</span>`;
      }
    }
    
    if (typeof result === 'object') {
      let html = '<div class="result">';
      for (const [key, value] of Object.entries(result)) {
        html += `<div class="field"><strong>${key}:</strong> ${this.format(value, 'html')}</div>`;
      }
      html += '</div>';
      return html;
    }
    
    return `<span>${result}</span>`;
  }

  formatMarkdown(result) {
    if (typeof result === 'number') {
      return `\`${this.formatNumber(result)}\``;
    }
    
    if (Array.isArray(result)) {
      if (Array.isArray(result[0])) {
        // Matrix as table
        let md = '| ' + result[0].map((_, i) => `Col ${i + 1}`).join(' | ') + ' |\n';
        md += '| ' + result[0].map(() => '---').join(' | ') + ' |\n';
        result.forEach(row => {
          md += '| ' + row.map(v => this.formatNumber(v)).join(' | ') + ' |\n';
        });
        return md;
      } else {
        // Vector
        return '`[' + result.map(v => this.formatNumber(v)).join(', ') + ']`';
      }
    }
    
    if (typeof result === 'object') {
      let md = '';
      for (const [key, value] of Object.entries(result)) {
        md += `**${key}:** ${this.format(value, 'markdown')}\n\n`;
      }
      return md.trim();
    }
    
    return `\`${result}\``;
  }
}

module.exports = ResultFormatter;