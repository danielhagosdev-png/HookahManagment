let result;

/** True when WebGL 2 is available and the visitor has not asked for reduced motion. */
export function canShow3D() {
  if (result === undefined) result = detect();
  return result;
}

function detect() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}
