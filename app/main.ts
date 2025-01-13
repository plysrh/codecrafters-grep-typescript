const args = process.argv;
const pattern = args[3];
const inputLine: string = await Bun.stdin.text();

function matchPattern(inputLine: string, pattern: string): boolean {
  const parsePattern = (pattern: string): string[] => {
    const tokens = [];
    let i = 0;

    while (i < pattern.length) {
      if (pattern[i] === '\\' && i + 1 < pattern.length) {
        tokens.push(pattern.slice(i, i + 2));

        i += 2;
      } else if (pattern[i] === '[') {
        const end = pattern.indexOf(']', i);

        tokens.push(pattern.slice(i, end + 1));
        i = end + 1;
      } else {
        tokens.push(pattern[i]);

        i++;
      }
    }

    return tokens;
  }
  const matchChar = (char: string, token: string): boolean => {
    if (token === '\\d') {
      return /\d/.test(char);
    }

    if (token === '\\w') {
      return /\w/.test(char);
    }

    if (token.startsWith('[') && token.endsWith(']')) {
      const chars = token.slice(1, -1);

      if (chars.startsWith('^')) {
        return !chars.slice(1).includes(char);
      }

      return chars.includes(char);
    }

    return char === token;
  };
  const matchSequence = (input: string, tokens: string[], start: number): boolean => {
    let pos = start;

    for (const token of tokens) {
      if (pos >= input.length || !matchChar(input[pos], token)) {
        return false;
      }
      pos++;
    }

    return true;
  };

  const startsWithAnchor = pattern.startsWith('^');
  const endsWithAnchor = pattern.endsWith('$');
  let actualPattern = pattern;

  if (startsWithAnchor) {
    actualPattern = actualPattern.slice(1);
  }

  if (endsWithAnchor) {
    actualPattern = actualPattern.slice(0, -1);
  }

  const tokens = parsePattern(actualPattern);

  if (startsWithAnchor && endsWithAnchor) {
    return tokens.length === inputLine.length && matchSequence(inputLine, tokens, 0);
  } else if (startsWithAnchor) {
    return matchSequence(inputLine, tokens, 0);
  } else if (endsWithAnchor) {
    const startPos = inputLine.length - tokens.length;
    return startPos >= 0 && matchSequence(inputLine, tokens, startPos);
  }

  for (let i = 0; i <= inputLine.length - tokens.length; i++) {
    if (matchSequence(inputLine, tokens, i)) {
      return true;
    }
  }
  return false;
}

if (args[2] !== "-E") {
  console.log("Expected first argument to be '-E'");
  process.exit(1);
}

// You can use print statements as follows for debugging, they'll be visible when running tests.
console.error("Logs from your program will appear here!");

// Uncomment this block to pass the first stage
if (matchPattern(inputLine, pattern)) {
  process.exit(0);
} else {
  process.exit(1);
}
