module.exports = function (api) {
  api.cache(true);
  return {
    // babel-preset-expo ya incluye el plugin de Reanimated/Worklets en SDKs recientes.
    presets: [['babel-preset-expo', { jsxImportSource: 'nativewind' }], 'nativewind/babel'],
  };
};
