// Embedded in the sandboxed document. Only dimensions cross the frame boundary.
(() => {
  const report = () => {
    window.parent.postMessage(
      { type: 'resources:height', height: document.body.scrollHeight },
      '*',
    );
  };
  window.addEventListener('message', (event) => {
    if (event.source === window.parent && event.data?.type === 'resources:request-height') report();
  });
  window.addEventListener('load', report);
  new ResizeObserver(report).observe(document.body);
})();
