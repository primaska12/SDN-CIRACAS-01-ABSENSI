module.exports = function(fileInfo, api) {
  const j = api.jscodeshift;
  const root = j(fileInfo.source);

  // 1. Find all CallExpressions where callee is MemberExpression
  // e.g. db.prepare(...).all(...)
  root.find(j.CallExpression, {
    callee: {
      type: 'MemberExpression',
      object: {
        type: 'CallExpression',
        callee: {
          type: 'MemberExpression',
          object: { name: 'db' },
          property: { name: 'prepare' }
        }
      },
      property: { name: (name) => ['all', 'get', 'run'].includes(name) }
    }
  }).forEach(path => {
    // Replace with AwaitExpression
    j(path).replaceWith(j.awaitExpression(path.node));
  });

  // 2. Find all CallExpressions where callee is MemberExpression
  // e.g. stmt.all(...)
  root.find(j.CallExpression, {
    callee: {
      type: 'MemberExpression',
      property: { name: (name) => ['all', 'get', 'run'].includes(name) }
    }
  }).forEach(path => {
    // Check if object is an Identifier (like stmt, stmtUpdate)
    if (path.node.callee.object.type === 'Identifier') {
      const name = path.node.callee.object.name;
      if (name.startsWith('stmt')) {
        j(path).replaceWith(j.awaitExpression(path.node));
      }
    }
  });

  // 3. Find transaction() calls
  root.find(j.CallExpression, {
    callee: { name: 'transaction' }
  }).forEach(path => {
    j(path).replaceWith(j.awaitExpression(path.node));
  });

  // 4. Find db.exec() calls
  root.find(j.CallExpression, {
    callee: {
      type: 'MemberExpression',
      object: { name: 'db' },
      property: { name: 'exec' }
    }
  }).forEach(path => {
    j(path).replaceWith(j.awaitExpression(path.node));
  });

  // 5. Make all route handlers async
  root.find(j.CallExpression, {
    callee: {
      type: 'MemberExpression',
      object: { name: 'app' },
      property: { name: (name) => ['get', 'post', 'put', 'delete'].includes(name) }
    }
  }).forEach(path => {
    const args = path.node.arguments;
    if (args.length > 1 && args[1].type === 'ArrowFunctionExpression') {
      args[1].async = true;
    }
  });

  // 6. Find db.transaction(() => {}) and make the callback async
  root.find(j.CallExpression, {
    callee: {
      type: 'MemberExpression',
      object: { name: 'db' },
      property: { name: 'transaction' }
    }
  }).forEach(path => {
    const args = path.node.arguments;
    if (args.length > 0 && args[0].type === 'ArrowFunctionExpression') {
      args[0].async = true;
    }
  });

  return root.toSource();
};
