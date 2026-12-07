/**
 * ARVO Real-World Physics & Robotics Environment Engine
 */

export function createDefaultPhysics() {
  return {
    ambientTempC: 28.5,
    humidityPct: 62,
    obstacleDistCm: 15.2,
    ambientLux: 450,
    irObstacle: false,
    soilMoisturePct: 35,
    potentiometerPct: 50,
    sensorNoiseEnabled: false,
    closedLoopEnabled: true,
    roverMode: false,
    rover: createDefaultRover(),
  };
}

export function createDefaultRover() {
  return {
    x: 65,
    y: 100,
    headingDeg: 0, // 0 = +X (right), 90 = +Y (down)
    leftPwm: 0, // -255..255
    rightPwm: 0, // -255..255
    servoNeckDeg: 90, // 90 = straight ahead
    collisionCount: 0,
    trail: [{ x: 65, y: 100 }],
    arenaWidth: 300,
    arenaHeight: 200,
    obstacles: [
      { id: 'box1', x: 140, y: 68, w: 36, h: 64, label: 'Crate A' },
      { id: 'box2', x: 220, y: 26, w: 34, h: 48, label: 'Pillar B' },
      { id: 'box3', x: 215, y: 130, w: 42, h: 38, label: 'Block C' },
    ],
  };
}

/**
 * Ray-AABB intersection in 2D. Returns distance t >= 0 or Infinity.
 */
function intersectRayBox(ox, oy, dx, dy, bx, by, bw, bh) {
  const invX = dx !== 0 ? 1 / dx : 1e12;
  const invY = dy !== 0 ? 1 / dy : 1e12;
  const t1 = (bx - ox) * invX;
  const t2 = (bx + bw - ox) * invX;
  const t3 = (by - oy) * invY;
  const t4 = (by + bh - oy) * invY;

  const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4));
  const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4));

  if (tmax < 0 || tmin > tmax) return Infinity;
  return tmin >= 0 ? tmin : tmax;
}

/**
 * Raycast from rover's front ultrasonic sensor along (heading + servoOffset).
 */
export function raycastRoverUltrasonic(rover) {
  const servoOffsetDeg = (rover.servoNeckDeg ?? 90) - 90;
  const rayAngleRad = ((rover.headingDeg + servoOffsetDeg) * Math.PI) / 180;
  const dx = Math.cos(rayAngleRad);
  const dy = Math.sin(rayAngleRad);

  // Sensor mounted 12 cm ahead of rover center
  const hRad = (rover.headingDeg * Math.PI) / 180;
  const ox = rover.x + Math.cos(hRad) * 12;
  const oy = rover.y + Math.sin(hRad) * 12;

  let minDist = 400;

  // Arena walls
  if (dx > 1e-6) minDist = Math.min(minDist, (rover.arenaWidth - ox) / dx);
  if (dx < -1e-6) minDist = Math.min(minDist, (0 - ox) / dx);
  if (dy > 1e-6) minDist = Math.min(minDist, (rover.arenaHeight - oy) / dy);
  if (dy < -1e-6) minDist = Math.min(minDist, (0 - oy) / dy);

  // Obstacles
  for (const obs of rover.obstacles) {
    const t = intersectRayBox(ox, oy, dx, dy, obs.x, obs.y, obs.w, obs.h);
    if (t < minDist) minDist = t;
  }

  return Math.max(2, Math.min(400, Number(minDist.toFixed(1))));
}

function pointCollidesRover(x, y, radius, rover) {
  if (x - radius < 0 || x + radius > rover.arenaWidth) return true;
  if (y - radius < 0 || y + radius > rover.arenaHeight) return true;
  for (const obs of rover.obstacles) {
    const closestX = Math.max(obs.x, Math.min(x, obs.x + obs.w));
    const closestY = Math.max(obs.y, Math.min(y, obs.y + obs.h));
    const distSq = (x - closestX) ** 2 + (y - closestY) ** 2;
    if (distSq < radius * radius) return true;
  }
  return false;
}

/**
 * Step real-world physics forward by dtSec seconds.
 */
export function stepPhysics(physics, dtSec, actuatorOutputs = {}) {
  if (dtSec <= 0) return;

  // Differential-drive rover kinematics when active
  if (physics.roverMode && physics.rover) {
    const rover = physics.rover;
    const maxSpeedCmPerSec = 52;
    const wheelBaseCm = 18;
    const roverRadius = 13;

    const leftPwm = Number(actuatorOutputs.leftMotorPwm ?? 0);
    const rightPwm = Number(actuatorOutputs.rightMotorPwm ?? 0);
    rover.leftPwm = leftPwm;
    rover.rightPwm = rightPwm;
    if (typeof actuatorOutputs.servoNeckDeg === 'number') {
      rover.servoNeckDeg = actuatorOutputs.servoNeckDeg;
    }

    const vL = (leftPwm / 255) * maxSpeedCmPerSec;
    const vR = (rightPwm / 255) * maxSpeedCmPerSec;
    const v = (vL + vR) / 2;
    const omegaRad = (vR - vL) / wheelBaseCm;

    const newHeadingDeg = (rover.headingDeg + (omegaRad * dtSec * 180) / Math.PI + 360) % 360;
    const rad = (newHeadingDeg * Math.PI) / 180;
    const nextX = rover.x + Math.cos(rad) * v * dtSec;
    const nextY = rover.y + Math.sin(rad) * v * dtSec;

    rover.headingDeg = newHeadingDeg;
    if (!pointCollidesRover(nextX, nextY, roverRadius, rover)) {
      rover.x = nextX;
      rover.y = nextY;
      const last = rover.trail[rover.trail.length - 1];
      if (!last || Math.hypot(nextX - last.x, nextY - last.y) > 4) {
        rover.trail.push({ x: nextX, y: nextY });
        if (rover.trail.length > 140) rover.trail.shift();
      }
    } else if (Math.abs(v) > 2) {
      rover.collisionCount += 1;
    }

    physics.obstacleDistCm = raycastRoverUltrasonic(rover);
  }

  // Closed-loop climate & irrigation feedback (for Greenhouse / Fan / Pump scenarios)
  if (physics.closedLoopEnabled) {
    if (actuatorOutputs.fanActive) {
      // Fan cools ambient temperature slowly toward 23°C
      if (physics.ambientTempC > 23) {
        physics.ambientTempC = Math.max(23, Number((physics.ambientTempC - 0.35 * dtSec).toFixed(2)));
      }
    }
    if (actuatorOutputs.pumpActive) {
      // Water pump raises soil moisture
      physics.soilMoisturePct = Math.min(95, Number((physics.soilMoisturePct + 4.5 * dtSec).toFixed(1)));
    }
  }
}

/**
 * Compute ultrasonic echo pulse width in microseconds using temperature-compensated speed of sound.
 */
export function distanceToEchoMicros(distanceCm, tempC = 20, addNoise = false) {
  const safeDist = Math.max(2, Math.min(400, Number(distanceCm) || 20));
  const jitter = addNoise ? (Math.random() - 0.5) * 0.3 : 0;
  const d = Math.max(2, safeDist + jitter);
  // Speed of sound in m/s: 331.3 + 0.606 * T -> in cm/us: * 0.0001
  const speedCmPerUs = (331.3 + 0.606 * (Number(tempC) || 20)) * 0.0001;
  return Math.round((2 * d) / speedCmPerUs);
}
