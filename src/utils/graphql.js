// Parse the GraphQL variables box without ever throwing.
// Returns { variables, error }, where error is null or a message for the user.
export function parseGraphqlVariables(text) {
  if (!text || !text.trim()) return { variables: {}, error: null };

  let variables;
  try {
    variables = JSON.parse(text);
  } catch (err) {
    return { variables: {}, error: `GraphQL variables are not valid JSON: ${err.message}` };
  }

  if (variables !== null && (typeof variables !== 'object' || Array.isArray(variables))) {
    return { variables: {}, error: 'GraphQL variables must be a JSON object, such as {"id": 1}' };
  }
  return { variables, error: null };
}
