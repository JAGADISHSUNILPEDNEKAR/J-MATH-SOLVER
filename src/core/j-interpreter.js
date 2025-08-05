// src/core/j-interpreter.js - J Language Interpreter Interface
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs').promises;
const os = require('os');

class JInterpreter {
  constructor(options = {}) {
    this.options = {
      jPath: options.jPath || 'jconsole', // Path to J interpreter
      timeout: options.maxExecutionTime || 30000,
      workingDir: options.workingDir || os.tmpdir(),
      ...options
    };
    
    this.sessionId = Date.now();
    this.executionTimes = [];
    this.isInitialized = false;
  }

  async initialize() {
    if (this.isInitialized) return;
    
    // Create working directory for temporary files
    this.workDir = path.join(this.options.workingDir, `j-math-${this.sessionId}`);
    await fs.mkdir(this.workDir, { recursive: true });
    
    // Load core J definitions
    await this.loadCoreDefinitions();
    
    this.isInitialized = true;
  }

  async loadCoreDefinitions() {
    // Core J definitions for mathematical operations
    const coreDefs = `
NB. Core mathematical definitions

NB. Linear algebra utilities
det =: -/ . *
inv =: %. 
eigenvalues =: 1 {"1 ,.@:>@{:@:Z.@:+@:(+@|:)
trace =: +/@:<@(0&{::"1)

NB. Statistical functions
mean =: +/ % #
variance =: <:@# %~ +/@:*:@(- mean)
stddev =: %:@:variance
median =: -:@:# {:: /:~
mode =: (~. {~ [: (i. >./) [: (#/.~) ])

NB. Polynomial operations
polyeval =: p.
polyroots =: p.
polyderiv =: p..
polyintegral =: 0 , ] % >:@i.@#

NB. Equation solving helpers
newton =: ] - %&p..
bisect =: -:@:(+/)

NB. Matrix operations
mmul =: +/ . *
transpose =: |:
identity =: =@i.

NB. Calculus operations
derivative =: D. 1
integral =: D. _1
limit =: 3 : 0
  'f x0' =. y
  h =. 1e_8
  (f x0+h) - (f x0-h) % 2*h
)

NB. Special functions
factorial =: !
gamma =: !@<:
beta =: * % !@:+
erf =: 2 * (%: o. 1) * [: +/ [: % [: ! >:@+:@i.@>:@<.@(10&*)

NB. Helpers
round =: <.@:(0.5&+)
isclose =: <&1e_9@:|@:-
    `;
    
    const defsFile = path.join(this.workDir, 'core_defs.ijs');
    await fs.writeFile(defsFile, coreDefs);
    
    // This would be loaded when executing J code
    this.coreDefsPath = defsFile;
  }

  async evaluate(expression, options = {}) {
    await this.initialize();
    
    const startTime = Date.now();
    
    try {
      // Prepare J script
      const script = await this.prepareScript(expression, options);
      const scriptPath = path.join(this.workDir, `script_${Date.now()}.ijs`);
      await fs.writeFile(scriptPath, script);
      
      // Execute J interpreter
      const result = await this.executeJ(scriptPath, options);
      
      const executionTime = Date.now() - startTime;
      this.executionTimes.push(executionTime);
      
      return this.parseResult(result);
    } catch (error) {
      throw new Error(`J evaluation error: ${error.message}`);
    }
  }

  async prepareScript(expression, options) {
    // Load core definitions
    let script = `load '${this.coreDefsPath}'\n\n`;
    
    // Add any custom definitions from options
    if (options.definitions) {
      script += options.definitions + '\n\n';
    }
    
    // Add the main expression
    script += expression + '\n';
    
    // Add output formatting
    if (options.format === 'json') {
      script += '\nNB. Format output as JSON-like structure\n';
      script += 'echo toJSON result\n';
    }
    
    return script;
  }

  async executeJ(scriptPath, options) {
    return new Promise((resolve, reject) => {
      const args = [scriptPath];
      const jProcess = spawn(this.options.jPath, args, {
        cwd: this.workDir,
        timeout: this.options.timeout
      });
      
      let stdout = '';
      let stderr = '';
      
      jProcess.stdout.on('data', (data) => {
        stdout += data.toString();
      });
      
      jProcess.stderr.on('data', (data) => {
        stderr += data.toString();
      });
      
      jProcess.on('close', (code) => {
        if (code !== 0) {
          reject(new Error(`J process exited with code ${code}: ${stderr}`));
        } else {
          resolve(stdout);
        }
      });
      
      jProcess.on('error', (error) => {
        reject(error);
      });
      
      // Handle timeout
      setTimeout(() => {
        jProcess.kill('SIGTERM');
        reject(new Error('J execution timeout'));
      }, this.options.timeout);
    });
  }

  parseResult(output) {
    // Remove J console prompts and clean output
    const lines = output.split('\n')
      .filter(line => !line.trim().startsWith('   '))
      .filter(line => line.trim() !== '');
    
    // Parse different output formats
    const result = lines.join('\n').trim();
    
    // Try to parse as numeric array
    if (/^[\d\s\.\-e]+$/.test(result)) {
      const values = result.split(/\s+/).map(v => parseFloat(v));
      return values.length === 1 ? values[0] : values;
    }
    
    // Try to parse as matrix
    if (result.includes('\n') && /^[\d\s\.\-e\n]+$/.test(result)) {
      return result.split('\n').map(row => 
        row.trim().split(/\s+/).map(v => parseFloat(v))
      );
    }
    
    // Return as string for complex results
    return result;
  }

  // Execute raw J expression without preprocessing
  async executeRaw(expression) {
    const scriptPath = path.join(this.workDir, `raw_${Date.now()}.ijs`);
    await fs.writeFile(scriptPath, expression);
    return await this.executeJ(scriptPath, {});
  }

  // Get J built-in functions
  async getBuiltins() {
    const result = await this.executeRaw('names_base_');
    return result.split(/\s+/).filter(name => name.length > 0);
  }

  // Clean up temporary files
  async cleanup() {
    if (this.workDir) {
      await fs.rmdir(this.workDir, { recursive: true });
    }
  }

  getLastExecutionTime() {
    return this.executionTimes[this.executionTimes.length - 1] || 0;
  }

  getAverageExecutionTime() {
    if (this.executionTimes.length === 0) return 0;
    return this.executionTimes.reduce((a, b) => a + b, 0) / this.executionTimes.length;
  }

  setOptions(options) {
    this.options = { ...this.options, ...options };
  }
}

module.exports = JInterpreter;