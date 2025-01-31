/**
 * Main entry point for the grep implementation
 * Handles command line arguments and orchestrates pattern matching
 */

import { readInput } from './file-utils';
import { matchPattern } from './pattern-matcher';

// Parse command line arguments
const args = process.argv;
const isRecursive = args[2] === '-r';  // Check for recursive flag
const patternIndex = isRecursive ? 4 : 3;  // Pattern position depends on -r flag
const pattern = args[patternIndex];  // The regex pattern to match
const paths = args.slice(patternIndex + 1);  // File/directory paths to search
// Read input from files or stdin
const allLines = await readInput(paths, isRecursive);

// Validate command line arguments
if (!isRecursive && args[2] !== "-E") {
  console.log("Expected first argument to be '-E'");
  process.exit(1);
}

if (isRecursive && args[3] !== "-E") {
  console.log("Expected second argument to be '-E' when using -r");
  process.exit(1);
}

// Debug output (visible during tests)
console.error("Logs from your program will appear here!");

// Process each line and check for pattern matches
const multipleFiles = isRecursive || paths.length > 1;  // Show filename prefix when needed
let hasMatch = false;

// Check each line against the pattern
for (const { line, filename } of allLines) {
  if (matchPattern(line, pattern)) {
    // Print matching line with filename prefix if multiple files
    if (filename && multipleFiles) {
      console.log(`${filename}:${line}`);
    } else {
      console.log(line);
    }

    hasMatch = true;
  }
}

// Exit with appropriate code (0 = match found, 1 = no matches)
process.exit(hasMatch ? 0 : 1);
