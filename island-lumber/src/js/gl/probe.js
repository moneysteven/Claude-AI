// The WebGL check, run at start-up (it is cheap): a device without a usable GPU gets MODE.lite
// from the first frame instead of switching later. The context is kept and handed to the GL layer.

/** @returns {{ canvas: HTMLCanvasElement, gl: WebGL2RenderingContext } | null} */
export function probeGL(forced) {
  try {
    const canvas = document.createElement('canvas');
    // failIfMajorPerformanceCaveat: the browser refuses a software or known-slow context, and such
    // devices get MODE.lite (2.6). A forced ?mode= still renders (QA in a GPU-less lab).
    const gl = canvas.getContext('webgl2', {
      alpha: true, antialias: false, premultipliedAlpha: true, depth: false, stencil: false,
      powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !forced,
    });
    if (!gl) return null;
    // Some browsers hand out a software rasteriser without flagging it: that is "no GPU" too.
    if (!forced) {
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      const renderer = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
      if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer)) {
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return null;
      }
    }
    return { canvas, gl };
  } catch {
    return null;
  }
}
