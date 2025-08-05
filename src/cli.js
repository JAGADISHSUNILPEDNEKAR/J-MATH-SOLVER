#!/usr/bin/env node
// src/cli.js - Command Line Interface for J Math Solver
const { program } = require('commander');
const chalk = require('chalk');
const inquirer = require('inquirer');
const fs = require('fs').promises;
const path = require('path');
const solver = require('./index');
const ResultFormatter = require('./core/result-formatter');

// ASCII Art Banner
const banner = `
╔══════════════════════════════════════╗
║     J Math Solver - v1.0.0           ║
║  Mathematical Problem Solving in J   ║
╚══════════════════════════════════════╝
`;

program
  .name('j-math')
  .description('Interactive mathematical problem solver using J programming language')
  .version('1.0.0');

// Solve command
program
  .command('solve <expression>')
  .description('Solve a mathematical expression or equation')
  .option('-t, --type <type>', 'Problem type (algebra|statistics|modeling)')
  .option('-f, --format <format>', 'Output format (text|latex|json)', 'text')
  .option('-v, --verbose', 'Show detailed execution steps')
  .action(async (expression, options) => {
    try {
      console.log(chalk.cyan('Solving...'));
      
      const result = await solver.solve(expression, {
        type: options.type,
        verbose: options.verbose
      });
      
      if (result.success) {
        const formatter = new ResultFormatter();
        const formatted = formatter.format(result.result, options.format);
        console.log(chalk.green('Solution:'));
        console.log(formatted);
        
        if (options.verbose) {
          console.log(chalk.gray(`Execution time: ${result.executionTime}ms`));
        }
      } else {
        console.error(chalk.red('Error:'), result.error);
      }
    } catch (error) {
      console.error(chalk.red('Error:'), error.message);
      process.exit(1);
    }
  });

// Execute J code
program
  .command('exec <code>')
  .description('Execute raw J code')
  .option('-f, --file', 'Treat input as file path')
  .action(async (code, options) => {
    try {
      let jCode = code;
      
      if (options.file) {
        jCode = await fs.readFile(code, 'utf8');
      }
      
      console.log(chalk.cyan('Executing J code...'));
      const result = await solver.executeJ(jCode);
      
      console.log(chalk.green('Result:'));
      console.log(result);
    } catch (error) {
      console.error(chalk.red('Error:'), error.message);
      process.exit(1);
    }
  });

// Interactive mode
program
  .command('interactive')
  .alias('i')
  .description('Start interactive REPL mode')
  .action(async () => {
    console.log(chalk.cyan(banner));
    console.log(chalk.yellow('Welcome to J Math Solver Interactive Mode'));
    console.log(chalk.gray('Type "help" for available commands, "exit" to quit\n'));
    
    const repl = async () => {
      const { command } = await inquirer.prompt([
        {
          type: 'input',
          name: 'command',
          message: chalk.green('j-math>'),
          prefix: ''
        }
      ]);
      
      if (command.toLowerCase() === 'exit') {
        console.log(chalk.yellow('Goodbye!'));
        process.exit(0);
      }
      
      if (command.toLowerCase() === 'help') {
        showHelp();
        return repl();
      }
      
      if (command.toLowerCase() === 'functions') {
        showAvailableFunctions();
        return repl();
      }
      
      try {
        const result = await solver.solve(command);
        if (result.success) {
          console.log(chalk.green('Result:'), result.result);
        } else {
          console.log(chalk.red('Error:'), result.error);
        }
      } catch (error) {
        console.error(chalk.red('Error:'), error.message);
      }
      
      return repl();
    };
    
    repl();
  });

// Statistics command
program
  .command('stats <data>')
  .description('Compute statistics on data')
  .option('-i, --input <file>', 'Input CSV file')
  .option('-c, --column <name>', 'Column name for CSV data')
  .option('-o, --operation <op>', 'Statistical operation', 'summary')
  .action(async (data, options) => {
    try {
      let inputData = data;
      
      if (options.input) {
        // Load from CSV
        const content = await fs.readFile(options.input, 'utf8');
        inputData = `loadCSV '${options.input}'`;
        if (options.column) {
          inputData += ` column '${options.column}'`;
        }
      }
      
      const expression = `${options.operation} ${inputData}`;
      const result = await solver.solve(expression, { type: 'statistics' });
      
      if (result.success) {
        console.log(chalk.green('Statistics:'));
        console.log(result.result);
      } else {
        console.error(chalk.red('Error:'), result.error);
      }
    } catch (error) {
      console.error(chalk.red('Error:'), error.message);
      process.exit(1);
    }
  });

// Model command
program
  .command('model <type>')
  .description('Run mathematical models')
  .option('-p, --params <json>', 'Model parameters as JSON')
  .option('-o, --output <file>', 'Output results to file')
  .action(async (type, options) => {
    try {
      let params = {};
      if (options.params) {
        params = JSON.parse(options.params);
      }
      
      const expression = `model ${type} ${JSON.stringify(params)}`;
      const result = await solver.solve(expression, { type: 'modeling' });
      
      if (result.success) {
        console.log(chalk.green('Model Results:'));
        console.log(result.result);
        
        if (options.output) {
          await fs.writeFile(options.output, JSON.stringify(result.result, null, 2));
          console.log(chalk.gray(`Results saved to ${options.output}`));
        }
      } else {
        console.error(chalk.red('Error:'), result.error);
      }
    } catch (error) {
      console.error(chalk.red('Error:'), error.message);
      process.exit(1);
    }
  });

// Helper functions
function showHelp() {
  console.log(chalk.yellow('\nAvailable commands:'));
  console.log('  help       - Show this help message');
  console.log('  functions  - List available functions');
  console.log('  exit       - Exit interactive mode');
  console.log('\nExamples:');
  console.log('  solve x^2 + 2*x - 3 = 0');
  console.log('  mean [1, 2, 3, 4, 5]');
  console.log('  matrix [[1,2],[3,4]] * [[5,6],[7,8]]');
  console.log();
}

function showAvailableFunctions() {
  const functions = solver.getAvailableFunctions();
  
  console.log(chalk.yellow('\nAvailable Functions:'));
  
  console.log(chalk.cyan('\nAlgebra:'));
  functions.algebra.forEach(fn => console.log(`  - ${fn}`));
  
  console.log(chalk.cyan('\nStatistics:'));
  functions.statistics.forEach(fn => console.log(`  - ${fn}`));
  
  console.log(chalk.cyan('\nModeling:'));
  functions.modeling.forEach(fn => console.log(`  - ${fn}`));
  
  console.log();
}

// Parse arguments
program.parse(process.argv);

// Show help if no arguments
if (!process.argv.slice(2).length) {
  program.outputHelp();
}