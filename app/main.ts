const args = process.argv;
const pattern = args[3];
const inputLine: string = await Bun.stdin.text();

function matchPattern(inputLine: string, pattern: string): boolean {
  const parsePattern = (pattern: string): Array<{ token: string, quantifier?: string, alternatives?: string[], isCapture?: boolean, isBackref?: number }> => {
    const tokens = [];
    let i = 0;

    while (i < pattern.length) {
      let token = '';
      let alternatives = undefined;
      let isCapture = false;
      let isBackref = undefined;

      if (pattern[i] === '\\' && i + 1 < pattern.length) {
        if (pattern[i + 1] >= '1' && pattern[i + 1] <= '9') {
          token = pattern.slice(i, i + 2);
          isBackref = parseInt(pattern[i + 1]);
          i += 2;
        } else {
          token = pattern.slice(i, i + 2);
          i += 2;
        }
      } else if (pattern[i] === '[') {
        const end = pattern.indexOf(']', i);

        token = pattern.slice(i, end + 1);
        i = end + 1;
      } else if (pattern[i] === '(') {
        const end = pattern.indexOf(')', i);
        const groupContent = pattern.slice(i + 1, end);

        isCapture = true;

        if (groupContent.includes('|')) {
          alternatives = groupContent.split('|');
        }

        token = pattern.slice(i, end + 1);
        i = end + 1;
      } else {
        token = pattern[i];
        i++;
      }

      let quantifier = undefined;

      if (i < pattern.length && (pattern[i] === '+' || pattern[i] === '?')) {
        quantifier = pattern[i];
        i++;
      }

      tokens.push({ token, quantifier, alternatives, isCapture, isBackref });
    }

    return tokens;
  }
  const matchChar = (char: string, token: string): boolean => {
    if (token === '.') {
      return true;
    }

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
  const matchAlternative = (input: string, alternative: string, start: number, captures: string[] = []): number => {
    const altTokens = parsePattern(alternative);

    return matchSequence(input, altTokens, start, captures);
  };
  const matchSequence = (input: string, tokens: Array<{ token: string, quantifier?: string, alternatives?: string[], isCapture?: boolean, isBackref?: number }>, start: number, captures: string[] = []): number => {
    let captureGroupCount = 0;
    const tryMatch = (tokenIndex: number, pos: number): number => {
      if (tokenIndex >= tokens.length) {
        return pos;
      }

      const { token, quantifier, alternatives, isCapture, isBackref } = tokens[tokenIndex];

      if (isBackref) {
        const capturedText = captures[isBackref - 1];

        if (!capturedText) {
          return -1;
        }

        if (pos + capturedText.length > input.length) {
          return -1;
        }

        if (input.slice(pos, pos + capturedText.length) !== capturedText) {
          return -1;
        }

        return tryMatch(tokenIndex + 1, pos + capturedText.length);
      }

      if (isCapture) {
        const currentCaptureIndex = captureGroupCount++;
        const groupContent = token.slice(1, -1);

        if (alternatives) {
          for (const alt of alternatives) {
            const savedCaptures = [...captures];
            const result = matchAlternative(input, alt, pos, captures);

            if (result !== -1) {
              captures[currentCaptureIndex] = input.slice(pos, result);

              const finalResult = tryMatch(tokenIndex + 1, result);

              if (finalResult !== -1) {
                return finalResult;
              }
            }

            for (let i = 0; i < savedCaptures.length; i++) {
              captures[i] = savedCaptures[i];
            }
          }
          return -1;
        } else {
          const groupTokens = parsePattern(groupContent);

          for (let len = 1; len <= input.length - pos; len++) {
            const candidateText = input.slice(pos, pos + len);
            const testResult = matchSequence(candidateText, groupTokens, 0, [...captures]);

            if (testResult === len) {
              const savedCaptures = [...captures];

              captures[currentCaptureIndex] = candidateText;

              const result = tryMatch(tokenIndex + 1, pos + len);

              if (result !== -1) {
                return result;
              }

              for (let i = 0; i < savedCaptures.length; i++) {
                captures[i] = savedCaptures[i];
              }
            }
          }
          return -1;
        }
      }

      if (quantifier === '+') {
        if (pos >= input.length || !matchChar(input[pos], token)) {
          return -1;
        }

        let matchCount = 1;
        let currentPos = pos + 1;

        while (currentPos < input.length && matchChar(input[currentPos], token)) {
          matchCount++;
          currentPos++;
        }

        for (let consumed = matchCount; consumed >= 1; consumed--) {
          const nextPos = pos + consumed;
          const result = tryMatch(tokenIndex + 1, nextPos);

          if (result !== -1) {
            return result;
          }
        }

        return -1;
      } else if (quantifier === '?') {
        const withMatch = (pos < input.length && matchChar(input[pos], token))
          ? tryMatch(tokenIndex + 1, pos + 1)
          : -1;

        if (withMatch !== -1) {
          return withMatch;
        }

        return tryMatch(tokenIndex + 1, pos);
      } else {
        if (pos >= input.length || !matchChar(input[pos], token)) {
          return -1;
        }

        return tryMatch(tokenIndex + 1, pos + 1);
      }
    };

    return tryMatch(0, start);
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
    const endPos = matchSequence(inputLine, tokens, 0);

    return endPos === inputLine.length;
  } else if (startsWithAnchor) {
    return matchSequence(inputLine, tokens, 0) !== -1;
  } else if (endsWithAnchor) {
    for (let i = 0; i <= inputLine.length; i++) {
      const endPos = matchSequence(inputLine, tokens, i);

      if (endPos === inputLine.length) {
        return true;
      }
    }

    return false;
  }

  for (let i = 0; i <= inputLine.length; i++) {
    if (matchSequence(inputLine, tokens, i) !== -1) {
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
