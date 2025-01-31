/**
 * Recursively gets all files from a given path
 * @param path - File or directory path to search
 * @returns Array of file paths found
 */
export async function getAllFiles(path: string): Promise<string[]> {
  try {
    // Get file/directory stats
    const stat = await import('fs/promises').then(fs => fs.stat(path));

    // If it's a file, return it directly
    if (stat.isFile()) {
      return [path];
    }

    // If it's a directory, scan recursively
    if (stat.isDirectory()) {
      const files: string[] = [];
      // Use glob pattern to find all files recursively
      const entries = await Array.fromAsync(new Bun.Glob('**/*').scan({ cwd: path }));

      for (const entry of entries) {
        // Build full path, avoiding double slashes
        const fullPath = path.endsWith('/') ? `${path}${entry}` : `${path}/${entry}`;
        const entryStat = await import('fs/promises').then(fs => fs.stat(fullPath));

        // Only include files, not directories
        if (entryStat.isFile()) {
          files.push(fullPath);
        }
      }
      return files;
    }
  } catch {
    // Return empty array if path doesn't exist or can't be accessed
    return [];
  }

  return [];
}

/**
 * Reads input from stdin or files and returns lines with optional filename info
 * @param paths - Array of file/directory paths to read from
 * @param isRecursive - Whether to search directories recursively
 * @returns Array of line objects with optional filename
 */
export async function readInput(paths: string[], isRecursive: boolean): Promise<{ line: string, filename?: string }[]> {
  let allLines: { line: string, filename?: string }[] = [];

  // If no paths provided, read from stdin
  if (paths.length === 0) {
    const input = await Bun.stdin.text();
    const lines = input.split('\n');

    // Remove empty trailing line if present
    if (lines[lines.length - 1] === '') {
      lines.pop();
    }

    // Map lines without filename info
    allLines = lines.map(line => ({ line }));
  } else {
    // Process file/directory paths
    const filesToProcess: string[] = [];

    for (const path of paths) {
      if (isRecursive) {
        // Get all files recursively from directories
        filesToProcess.push(...await getAllFiles(path));
      } else {
        // Add path directly (should be a file)
        filesToProcess.push(path);
      }
    }

    // Read content from each file
    for (const filename of filesToProcess) {
      const input = await Bun.file(filename).text();
      const lines = input.split('\n');

      // Remove empty trailing line if present
      if (lines[lines.length - 1] === '') {
        lines.pop();
      }

      // Map lines with filename info
      allLines.push(...lines.map(line => ({ line, filename })));
    }
  }

  return allLines;
}
