module.exports = {
  forbidden: [
    { name: 'resolve-imports', severity: 'error', from: {}, to: { couldNotResolve: true } },
    {
      name: 'pure-simulation',
      severity: 'error',
      from: { path: '^src/sim/' },
      to: { pathNot: '^src/sim/' },
    },
  ],
  options: {
    tsConfig: { fileName: 'tsconfig.json' },
    tsPreCompilationDeps: true,
    doNotFollow: { path: 'node_modules' },
  },
};
