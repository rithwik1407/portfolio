/**
 * Decides whether to load the 3D scene at all. The static orb stays when the visitor prefers less
 * motion, is saving data, has a weak device, or has no hardware-accelerated WebGL.
 */
export type Environment = {
  reducedMotion: boolean; saveData: boolean; memory: number | undefined; cores: number; webgl: boolean; override: string | null;
};

export function shouldRender3D(e: Environment): boolean {
  if (e.override === "off" || e.reducedMotion) return false;
  if (e.override === "on") return true;
  return !e.saveData && (e.memory ?? 8) > 2 && e.cores > 2 && e.webgl;
}

function hasFastWebGL(): boolean {
  try {
    const gl = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return gl !== null;
  } catch {
    return false;
  }
}

export function readEnvironment(): Environment {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  return {
    reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
    saveData: nav.connection?.saveData ?? false,
    memory: nav.deviceMemory,
    cores: nav.hardwareConcurrency || 4,
    webgl: hasFastWebGL(),
    override: new URLSearchParams(location.search).get("scene"), // ?scene=on or ?scene=off, for testing
  };
}

/** Pixels drawn per CSS pixel: the screen's own density up to `limit`. Ordinary monitors are drawn at 1.5x and scaled down. */
export const sceneDpr = (device: number, limit: number) => Math.min(limit, Math.max(1.5, device || 1));
