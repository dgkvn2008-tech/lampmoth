// Short-lived sparks in world space: drive exhaust, scoop shimmer, knock sparks and the ring of
// light a discovery throws off. Also the screen shake a knock gives.

const sparks = [];
export const shake = { amount: 0 };

function add(x, y, vx, vy, life, size, color) {
  if (sparks.length > 900) sparks.shift();
  sparks.push({ x, y, vx, vy, life, age: 0, size, color });
}

/** Emits this step's sparks for the ship and reacts to the survey's events. */
export function emitShipFx(ship, events, rand, dt) {
  const back = ship.angle + Math.PI;
  if (ship.thrust > 0) {
    const count = ship.boosting ? 4 : 2;
    for (let index = 0; index < count; index += 1) {
      const spread = (rand() - 0.5) * 0.5;
      const speed = (ship.boosting ? 260 : 170) + rand() * 80;
      add(ship.x + Math.cos(back) * 16, ship.y + Math.sin(back) * 16, ship.vx + Math.cos(back + spread) * speed, ship.vy + Math.sin(back + spread) * speed, 0.35 + rand() * 0.25, ship.boosting ? 3.2 : 2.4, ship.boosting ? '255,240,200' : '255,190,110');
    }
  }
  if (ship.retro) add(ship.x + Math.cos(ship.angle) * 14, ship.y + Math.sin(ship.angle) * 14, ship.vx + Math.cos(ship.angle) * 120, ship.vy + Math.sin(ship.angle) * 120, 0.25, 1.8, '200,220,255');
  if (ship.scoop > 0 && rand() < ship.scoop) {
    const side = rand() < 0.5 ? 1 : -1;
    const wing = ship.angle + side * 1.9;
    add(ship.x + Math.cos(wing) * 22, ship.y + Math.sin(wing) * 22, ship.vx * 0.9 + (rand() - 0.5) * 30, ship.vy * 0.9 + (rand() - 0.5) * 30, 0.6, 2, '255,210,120');
  }
  for (const event of events) {
    if (event.kind === 'knock') {
      shake.amount = Math.max(shake.amount, 6 + event.strength * 14);
      for (let index = 0; index < 18; index += 1) {
        const a = rand() * Math.PI * 2;
        add(ship.x, ship.y, ship.vx + Math.cos(a) * 160 * rand(), ship.vy + Math.sin(a) * 160 * rand(), 0.5, 2, '255,140,90');
      }
    }
    if (event.kind === 'discovery' || event.kind === 'land' || event.kind === 'dock') {
      for (let index = 0; index < 40; index += 1) {
        const a = (index / 40) * Math.PI * 2;
        add(ship.x, ship.y, ship.vx + Math.cos(a) * 220, ship.vy + Math.sin(a) * 220, 0.9, 2.4, event.kind === 'discovery' ? '185,164,255' : '127,214,194');
      }
    }
  }
}

export function stepFx(dt) {
  for (const spark of sparks) {
    spark.age += dt;
    spark.x += spark.vx * dt;
    spark.y += spark.vy * dt;
    spark.vx *= 1 - dt * 1.5;
    spark.vy *= 1 - dt * 1.5;
  }
  while (sparks.length && sparks[0].age > sparks[0].life) sparks.shift();
  for (let index = sparks.length - 1; index >= 0; index -= 1) if (sparks[index].age > sparks[index].life) sparks.splice(index, 1);
  shake.amount = Math.max(0, shake.amount - dt * 40);
}

export function drawFx(g, view) {
  g.globalCompositeOperation = 'lighter';
  for (const spark of sparks) {
    const fade = 1 - spark.age / spark.life;
    g.fillStyle = `rgba(${spark.color},${fade.toFixed(3)})`;
    const [x, y] = view.toScreen(spark.x, spark.y);
    const size = spark.size * view.zoom * (0.6 + fade);
    g.fillRect(x - size / 2, y - size / 2, size, size);
  }
  g.globalCompositeOperation = 'source-over';
}
