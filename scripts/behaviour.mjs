// The framework plugins handle focus, skipping and missing awaits.
// Check the callback itself so parameterised rows follow the same rules.
export default {
  meta: { type: 'problem', schema: [] },
  create(context) {
    const source = context.sourceCode;
    return {
      ImportDeclaration(node) {
        if (!['vitest', '@playwright/test'].includes(node.source.value)) return;
        for (const specifier of node.specifiers) {
          if (
            specifier.type !== 'ImportSpecifier' ||
            specifier.local.name !== specifier.imported.name
          ) {
            context.report({
              node: specifier,
              message: 'Use named framework imports without aliases.',
            });
          }
        }
      },
      Identifier(node) {
        if (node.name !== 'expect' || node.parent.type === 'ImportSpecifier') return;
        if (node.parent.type !== 'CallExpression' || node.parent.callee !== node) {
          context.report({
            node,
            message: 'Call expect directly. Aliases and soft assertions are unsupported.',
          });
        }
      },
      CallExpression(node) {
        const callee = node.callee;
        if (node.parent.type === 'CallExpression' && node.parent.callee === node) return;
        const name =
          callee.type === 'CallExpression' ? source.getText(callee.callee) : source.getText(callee);
        if (!/^(test|it)(\.(concurrent|sequential|each|for))*$/.test(name)) return;
        const scenario = node.arguments[0];
        const title =
          scenario?.type === 'TemplateLiteral'
            ? scenario.quasis.map((part) => part.value.cooked).join('%s')
            : scenario?.value;
        const body = node.arguments.at(-1)?.body;
        if (!/^Given_.+_When_.+_Then_.+$/.test(title) || body?.type !== 'BlockStatement') {
          context.report({
            node,
            message: 'Name the scenario Given_..._When_..._Then_... and use a block.',
          });
          return;
        }
        const sections = source
          .getCommentsInside(body)
          .filter(
            (comment) =>
              comment.type === 'Line' && /^(Given|When|Then)$/.test(comment.value.trim()),
          );
        if (sections.map((comment) => comment.value.trim()).join() !== 'Given,When,Then') {
          context.report({ node, message: 'Mark Given, When and Then in order.' });
          return;
        }
        const tokens = source.getTokens(body);
        const assertions = tokens.filter(
          (token, i) => token.value === 'expect' && tokens[i + 1]?.value === '(',
        );
        if (assertions.length !== 1 || assertions[0].range[0] < sections[2].range[1]) {
          context.report({ node, message: 'Use one direct expect call in the Then section.' });
        }
      },
    };
  },
};
