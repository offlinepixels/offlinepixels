// Runs the vendored ImageTracer off the page's main thread, so tracing a picture into SVG shapes does not freeze the page. Gets raw pixels, sends back the SVG text.
importScripts('../vendor/imagetracer.js');
self.onmessage = ({ data: { id, image, options } }) => {
  try { self.postMessage({ id, svg: self.ImageTracer.imagedataToSVG(image, options) }); }
  catch (e) { self.postMessage({ id, error: e.message }); }
};
