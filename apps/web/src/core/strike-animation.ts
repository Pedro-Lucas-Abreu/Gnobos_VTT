import type { GameObjects } from "phaser";
import type { CombatImpact } from "@gnobos/protocol";

type Point = { x: number; y: number };
type Strike = NonNullable<CombatImpact["strike"]>;

export function strikeContact(style: Strike["style"]): number {
  return style === "projectile" ? 340 : 220;
}

export function strikeLunge(age: number, style: Strike["style"]): number {
  const contact = strikeContact(style);
  if (age < 0 || age >= contact + 160) return 0;
  const strength = style === "projectile" ? 3 : 10;
  if (age < 80) return -strength * 0.28 * Math.sin(Math.PI * age / 80);
  return age < contact ? strength * ((age - 80) / (contact - 80)) ** 2
    : strength * (1 - (age - contact) / 160) ** 2;
}

export function drawStrike(
  graphics: GameObjects.Graphics, impact: CombatImpact, style: Strike["style"],
  origin: Point, target: Point, age: number, reducedMotion: boolean,
) {
  const contact = strikeContact(style);
  if (age < 0 || age > contact + 260) return;
  const angle = Math.atan2(target.y - origin.y, target.x - origin.x);
  const dx = Math.cos(angle), dy = Math.sin(angle);
  const color = impact.critical ? 0xffb558 : 0xffe4b5;
  const miss = impact.kind === "miss";
  const end = { x: target.x + (miss ? -dy * 14 : 0), y: target.y + (miss ? dx * 14 : 0) };
  const start = { x: origin.x + dx * 8, y: origin.y + dy * 8 };
  if (!reducedMotion && age >= 75 && age < contact + 70) {
    const progress = Math.min(1, (age - 75) / (contact - 75));
    const alpha = Math.min(1, 0.35 + progress) * (age < contact ? 1 : 1 - (age - contact) / 70);
    const x = start.x + (end.x - start.x) * progress, y = start.y + (end.y - start.y) * progress;
    if (style === "slash") {
      const sweep = angle - 1.25 + progress * 2.45;
      const pivot = { x: x - dx * 12, y: y - dy * 12 };
      graphics.lineStyle(7, color, alpha * 0.2).beginPath()
        .arc(pivot.x, pivot.y, 16, sweep - 0.8, sweep).strokePath();
      graphics.lineStyle(3, color, alpha).beginPath()
        .arc(pivot.x, pivot.y, 16, sweep - 0.65, sweep).strokePath();
    } else {
      const length = style === "projectile" ? 16 : 11;
      graphics.lineStyle(style === "blunt" ? 5 : 2, color, alpha)
        .lineBetween(x - dx * length, y - dy * length, x, y);
      if (style === "projectile") {
        graphics.fillStyle(color, alpha).fillTriangle(x + dx * 4, y + dy * 4, x - dx * 4 - dy * 3, y - dy * 4 + dx * 3, x - dx * 4 + dy * 3, y - dy * 4 - dx * 3);
      }
    }
  }
  if (miss || impact.amount === 0 || age < contact) return;
  const burst = (age - contact) / 260;
  const alpha = 1 - burst;
  graphics.lineStyle(impact.critical ? 3 : 2, color, alpha)
    .strokeCircle(end.x, end.y, reducedMotion ? 10 : 6 + burst * 17);
  if (reducedMotion) return;
  const count = impact.critical ? 8 : 5;
  for (let i = 0; i < count; i++) {
    const direction = angle + (i * 2 * Math.PI) / count;
    const vx = Math.cos(direction), vy = Math.sin(direction), radius = 8 + burst * 17;
    graphics.lineStyle(2, color, alpha).lineBetween(
      end.x + vx * radius, end.y + vy * radius,
      end.x + vx * (radius + 6 * alpha), end.y + vy * (radius + 6 * alpha),
    );
  }
}
