export const FOV = 14;
export const Z_NEAR = 1;
export const Z_FAR = 112;
export const PLAYER_Z = 4.5;
export const LANE_COUNT = 3;
export const LANE_INDICES = [-1, 0, 1] as const;
export type LaneIndex = -1 | 0 | 1;

export interface ViewportMetrics {
  width: number;
  height: number;
  centerX: number;
  horizonY: number;
  groundY: number;
  halfTrackWidth: number;
  heightUnit: number;
  trackBottomWidth: number;
}

export interface ProjectedPoint {
  x: number;
  y: number;
  scale: number;
  visible: boolean;
}

export function computeViewportMetrics(width: number, height: number): ViewportMetrics {
  const isPortrait = height > width * 1.05;
  const centerX = width * 0.5;
  const horizonY = height * (isPortrait ? 0.36 : 0.38);
  const groundY = height * (isPortrait ? 0.90 : 0.92);
  const maxHalfTrack = isPortrait ? width * 0.44 : Math.min(width * 0.36, height * 0.56);
  const halfTrackWidth = Math.max(120, maxHalfTrack);
  const heightUnit = (groundY - horizonY) * 0.255;

  return {
    width,
    height,
    centerX,
    horizonY,
    groundY,
    halfTrackWidth,
    heightUnit,
    trackBottomWidth: halfTrackWidth * 2,
  };
}

export function perspectiveScale(z: number): number {
  const clamped = Math.max(-FOV + 0.5, z);
  return FOV / (FOV + clamped);
}

/**
 * Projects a world point (laneX in [-1..1] lane centers, y >= 0, z >= 0)
 * into 2D Canvas screen space. Lane spacing spans -1.5..+1.5 total track half-width.
 */
export function projectWorld(
  metrics: ViewportMetrics,
  laneX: number,
  y: number,
  z: number
): ProjectedPoint {
  if (z <= -FOV + 1 || z > Z_FAR + 20) {
    return { x: 0, y: 0, scale: 0, visible: false };
  }
  const s = perspectiveScale(z);
  const laneSpread = metrics.halfTrackWidth * 0.62;
  const x = metrics.centerX + laneX * laneSpread * s;
  const groundScreenY = metrics.horizonY + (metrics.groundY - metrics.horizonY) * s;
  const screenY = groundScreenY - y * metrics.heightUnit * s;
  return { x, y: screenY, scale: s, visible: true };
}

export function trackHalfWidthAtZ(metrics: ViewportMetrics, z: number): number {
  return metrics.halfTrackWidth * perspectiveScale(z);
}
