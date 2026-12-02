export default {
  base: './', // относительные пути обязательны для Capacitor/WebView
  build: { target: 'es2019', outDir: 'dist', emptyOutDir: true },
  test: { environment: 'node', include: ['tests/**/*.test.js'] },
};
