import { applyHomography, courtHomography, PADEL_COURT, type Pt } from "./homography";
import { callRally, inferEnd, type BallEnd, type FlightSample, type RallyShotCall } from "./rallyOutcome";

const LINE_MARGIN_M = 0.4;

export interface CourtBall {
  t: number;
  /** Image coordinates, 0–1. */
  x: number;
  y: number;
}

export interface CourtPlayer {
  t: number;
  x: number;
  y: number;
}

/**
 * Phone behind the back glass, looking down the court.
 * With four corners the ball is mapped onto the 20×10 m court.
 * Confidence stays under 50% when the homography fails, the path is short,
 * or the ball finishes within 40 cm of a line. A clear ending can go above 50%.
 */
export function callFromPhone(input: {
  ball: CourtBall[];
  corners: Pt[];
  opponentTouched?: boolean | null;
  pressured?: boolean;
  comfortable?: boolean;
  serveNumber?: 1 | 2 | null;
  players?: CourtPlayer[];
}): (RallyShotCall & { reliable: boolean }) | null {
  const h = courtHomography(input.corners);
  if (!h || input.ball.length < 4) return null;
  const flight: FlightSample[] = [];
  const meters: Array<{ t: number; x: number; y: number }> = [];
  for (const point of input.ball) {
    const world = applyHomography(h, { x: point.x, y: point.y });
    if (!world) return null;
    const x = world.x / PADEL_COURT.widthM;
    const y = world.y / PADEL_COURT.lengthM;
    flight.push({ t: point.t, x, y, glass: glassAt(x, y) });
    meters.push({ t: point.t, x: world.x, y: world.y });
  }
  const touched =
    typeof input.opponentTouched === "boolean"
      ? input.opponentTouched
      : input.players
        ? touchedAfterBounce(meters, input.players)
        : null;
  const ball = inferPhoneEnd(flight);
  const call = callRally(
    [
      {
        t: input.ball[0].t,
        hitter: 1,
        flight,
        opponentTouched: touched,
        pressured: input.pressured,
        comfortable: input.comfortable,
        serveNumber: input.serveNumber,
        ball,
      },
    ],
    "court",
  )[0];
  const reliable = reliableEnding(meters, ball);
  return { ...call, confidence: reliable ? call.confidence : Math.min(call.confidence, 0.46), reliable };
}

function glassAt(x: number, y: number): FlightSample["glass"] {
  if (y > 0.95) return "back";
  if (x < 0.02 || x > 0.98) return "side";
  return null;
}

/** Side exit after a bounce is por tres. Over the far wall after a bounce is por cuatro. A ball that reaches the glass and comes back is still in play. */
export function inferPhoneEnd(flight: FlightSample[]): BallEnd {
  const bounces = bounceIndexes(flight);
  const last = flight[flight.length - 1];
  const left = last != null && (last.x < -0.02 || last.x > 1.02 || last.y < -0.02 || last.y > 1.02);
  const returned = cameBackFromGlass(flight);
  if (bounces.length >= 1 && returned && !left) return "glass_after_bounce";
  const end = inferEnd(flight, "court");
  if ((end === "out" || end === "glass_after_bounce") && bounces.length >= 1 && left) {
    if (last.y > 1.01 && last.x >= -0.05 && last.x <= 1.05) return "por_cuatro";
    if (last.x < -0.01 || last.x > 1.01) return "por_tres";
  }
  if (bounces.length >= 2 && end !== "net" && end !== "out" && end !== "glass_direct") return "double_bounce";
  return end;
}

function cameBackFromGlass(flight: FlightSample[]): boolean {
  for (let index = 1; index < flight.length - 1; index += 1) {
    const point = flight[index];
    const nearGlass = point.y > 0.9 && point.y <= 1.05 && point.x >= -0.05 && point.x <= 1.05;
    if (!nearGlass) continue;
    const later = flight.slice(index + 1);
    if (later.some((sample) => sample.y < point.y - 0.08 && sample.x >= 0 && sample.x <= 1 && sample.y >= 0)) return true;
  }
  return false;
}

function bounceIndexes(flight: FlightSample[]): number[] {
  const found: number[] = [];
  for (let index = 1; index < flight.length - 1; index += 1) {
    const before = flight[index].y - flight[index - 1].y;
    const after = flight[index + 1].y - flight[index].y;
    const inside = flight[index].x >= -0.05 && flight[index].x <= 1.05 && flight[index].y >= -0.05 && flight[index].y <= 1.05;
    if (before > 0.01 && after < -0.01 && inside) found.push(index);
  }
  return found;
}

function touchedAfterBounce(ball: Array<{ t: number; x: number; y: number }>, players: CourtPlayer[]): boolean {
  if (players.length === 0 || ball.length < 3) return false;
  const bounceAt = ball[Math.floor(ball.length / 2)].t;
  return players.some((player) => {
    if (player.t < bounceAt) return false;
    return ball.some((point) => Math.abs(point.t - player.t) < 0.3 && Math.hypot(point.x - player.x, point.y - player.y) < 1.5);
  });
}

function lineGap(x: number, y: number): number {
  const outsideX = x < 0 ? -x : x > PADEL_COURT.widthM ? x - PADEL_COURT.widthM : Infinity;
  const outsideY = y < 0 ? -y : y > PADEL_COURT.lengthM ? y - PADEL_COURT.lengthM : Infinity;
  if (outsideX < Infinity || outsideY < Infinity) return Math.min(outsideX, outsideY);
  return Math.min(x, PADEL_COURT.widthM - x, y, PADEL_COURT.lengthM - y);
}

function reliableEnding(ball: Array<{ x: number; y: number }>, kind: BallEnd): boolean {
  if (kind === "unknown" || kind === "in_play") return false;
  const last = ball[ball.length - 1];
  if (kind === "net" || kind === "double_bounce" || kind === "glass_after_bounce") return true;
  return lineGap(last.x, last.y) >= LINE_MARGIN_M;
}
