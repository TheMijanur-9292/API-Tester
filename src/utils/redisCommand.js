// Split a command line into arguments. An argument that starts with a quote runs
// to the matching quote; quotes elsewhere (e.g. in raw JSON) are kept as typed.
// Shared by server.js, which runs the command, and the destructive query check.
export function parseRedisCommand(input) {
  const tokens = input.match(/"(?:\\.|[^"\\])*"(?=\s|$)|'(?:\\.|[^'\\])*'(?=\s|$)|\S+/gs) || [];
  if (tokens.length === 0) throw new Error('Redis command is required');
  return tokens.map(token => {
    const quote = token[0];
    if (quote !== '"' && quote !== "'") return token;
    if (token.length < 2 || !token.endsWith(quote)) {
      throw new Error(`Unbalanced quotes in Redis command near: ${token}`);
    }
    return token.slice(1, -1).replace(/\\(["'\\])/g, '$1');
  });
}
