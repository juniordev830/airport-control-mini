import Phaser from 'phaser';
import { closestPending, landingResult, missionState, moveToward, withinRadius, estimatedArrivalSeconds, type Point, type MissionState } from './rules.js';
import { initialScore, scoreEvent, type ScoreState } from './scoring.js';

type Aircraft = { id: number; position: Point; speed: number; cleared: boolean; tint: number };
const W = 1000;
const H = 640;
const RUNWAY: Point = { x: 500, y: 328 };
const LAND_RADIUS = 22;
const TARGET_LANDINGS = 8;
const MAX_MISSES = 3;
const restartButton = document.querySelector<HTMLButtonElement>('#restart-game');
const restartActiveButton = document.querySelector<HTMLButtonElement>('#restart-active')!;
const pauseButton = document.querySelector<HTMLButtonElement>('#pause-game')!;
const authorizeButton = document.querySelector<HTMLButtonElement>('#authorize-next')!;
const gameSummary = document.querySelector<HTMLElement>('#game-summary')!;
const gameMessage = document.querySelector<HTMLElement>('#game-message')!;

function setText(element: HTMLElement, value: string): void {
  if (element.textContent !== value) element.textContent = value;
}

class AirportScene extends Phaser.Scene {
  private aircraft: Aircraft[] = [];
  private nextId = 1;
  private spawned = 0;
  private timer = 0;
  private landed = 0;
  private missed = 0;
  private score: ScoreState = initialScore();
  private phase: MissionState = 'active';
  private paused = false;
  private started = false;
  private focusAfterRestart = false;
  private radar!: Phaser.GameObjects.Graphics;
  private hud!: Phaser.GameObjects.Text;
  private notice!: Phaser.GameObjects.Text;

  constructor() { super('AirportScene'); }

  create(): void {
    this.aircraft = [];
    this.nextId = 1;
    this.spawned = 0;
    this.timer = 0;
    this.landed = 0;
    this.missed = 0;
    this.score = initialScore();
    this.phase = 'active';
    this.started = this.focusAfterRestart;
    this.paused = !this.started;
    if (restartButton) {
      restartButton.hidden = true;
      restartButton.onclick = () => {
        if (this.phase !== 'active') this.requestRestart();
      };
    }
    restartActiveButton.onclick = () => this.requestRestart();
    this.drawBackground();
    this.radar = this.add.graphics();
    this.hud = this.add.text(25, 19, '', {
      fontFamily: 'monospace', fontSize: '20px', fontStyle: 'bold', color: '#e1f9ff',
      backgroundColor: '#07182edb', padding: { x: 12, y: 9 }
    });
    this.notice = this.add.text(W / 2, H - 37, 'Selecione um avião antes de chegar à pista.', {
      fontFamily: 'sans-serif', fontSize: '17px', color: '#ffe6ad',
      backgroundColor: '#0d1c2d', padding: { x: 16, y: 6 }
    }).setOrigin(0.5);
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.phase !== 'active' || this.paused) return;
      const closest = closestPending(this.aircraft, { x: pointer.worldX, y: pointer.worldY });
      if (closest) this.authorize(closest);
    });
    authorizeButton.onclick = () => {
      const next = this.pendingAircraft()[0];
      if (next) this.authorize(next.plane);
    };
    pauseButton.onclick = () => {
      if (!this.started) {
        this.started = true;
        this.setPaused(false);
        authorizeButton.focus();
      } else this.setPaused(!this.paused);
    };
    const pauseOnInterruption = () => this.setPaused(true);
    const pauseWhenHidden = () => {
      if (document.hidden) pauseOnInterruption();
    };
    window.addEventListener('blur', pauseOnInterruption);
    document.addEventListener('visibilitychange', pauseWhenHidden);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener('blur', pauseOnInterruption);
      document.removeEventListener('visibilitychange', pauseWhenHidden);
    });
    this.setNotice(this.started ? 'Selecione um avião antes de chegar à pista.'
      : 'Leia os controles e use Iniciar partida quando estiver pronto.');
    this.input.keyboard?.on('keydown-R', (event: KeyboardEvent) => {
      if (!event.repeat) this.requestRestart();
    });
    this.spawnAircraft();
    this.refresh();
    if (this.focusAfterRestart) {
      this.focusAfterRestart = false;
      authorizeButton.focus();
    }
  }

  private requestRestart(): void {
    if (!this.started) return;
    if (this.phase === 'active') {
      // Freeze the arcade clock before asking; cancel preserves the entire state.
      // Resume explicitly even if the browser suppresses or dismisses the dialog.
      this.setPaused(true);
      if (!window.confirm('Reiniciar a partida e descartar o progresso atual?')) return;
    }
    this.focusAfterRestart = true;
    this.scene.restart();
  }

  private setPaused(paused: boolean): void {
    if (this.phase !== 'active' || this.paused === paused) return;
    this.paused = paused;
    this.setNotice(paused ? 'PAUSA: continue quando estiver pronto.' : 'Partida retomada.');
    this.refresh();
  }

  private pendingAircraft() {
    return this.aircraft.filter(plane => !plane.cleared)
      .map(plane => ({
        plane,
        eta: estimatedArrivalSeconds(plane.position, RUNWAY, plane.speed, LAND_RADIUS)
      }))
      .sort((a, b) => a.eta - b.eta || a.plane.id - b.plane.id);
  }

  private authorize(plane: Aircraft): void {
    if (this.phase !== 'active' || this.paused || plane.cleared) return;
    plane.cleared = true;
    this.setNotice(`Voo ${plane.id} autorizado para pouso!`);
    this.refresh();
  }

  private setNotice(message: string): void {
    this.notice.setText(message);
    setText(gameMessage, message);
  }

  private drawBackground(): void {
    const grid = this.add.graphics();
    grid.fillStyle(0x071e30);
    grid.fillRect(0, 0, W, H);
    grid.lineStyle(1, 0x16506b, 0.33);
    for (let x = 0; x <= W; x += 40) grid.lineBetween(x, 0, x, H);
    for (let y = 0; y <= H; y += 40) grid.lineBetween(0, y, W, y);
    grid.lineStyle(1, 0x3d99a8, 0.25);
    for (const radius of [115, 220, 310]) grid.strokeCircle(RUNWAY.x, RUNWAY.y, radius);
    grid.fillStyle(0x1d3445);
    grid.fillRoundedRect(376, 292, 248, 72, 8);
    grid.fillStyle(0x394f5b);
    grid.fillRoundedRect(402, 310, 195, 34, 3);
    grid.lineStyle(3, 0x9ce4f5, 0.9);
    grid.lineBetween(412, 327, 590, 327);
    grid.lineStyle(3, 0x95ee7e);
    grid.strokeCircle(RUNWAY.x, RUNWAY.y, LAND_RADIUS);
    this.add.text(625, 305, 'PISTA 01', { fontFamily: 'monospace', fontSize: '16px', color: '#a0d2e7' });
    this.add.text(37, H - 73, 'RADAR OPERACIONAL  •  CLIMA ESTÁVEL  •  ÁREA SIMULADA', {
      fontFamily: 'monospace', fontSize: '13px', color: '#719cac'
    });
  }

  private spawnAircraft(): void {
    if (this.spawned >= TARGET_LANDINGS + MAX_MISSES - 1 || this.phase !== 'active') return;
    const side = this.spawned % 4;
    const lane = (this.spawned * 83) % 180 - 90;
    const origins: Point[] = [
      { x: 40, y: RUNWAY.y + lane },
      { x: W - 40, y: RUNWAY.y + lane },
      { x: RUNWAY.x + lane, y: 45 },
      { x: RUNWAY.x + lane, y: H - 45 }
    ];
    this.aircraft.push({ id: this.nextId++, position: origins[side], speed: 61 + (this.spawned % 3) * 8, cleared: false, tint: 0xffce62 });
    this.spawned++;
  }

  update(_time: number, delta: number): void {
    if (this.phase !== 'active' || this.paused) return;
    const elapsed = Math.min(delta / 1000, 0.05);
    this.timer += delta;
    if (this.timer >= 3000) {
      this.timer = 0;
      this.spawnAircraft();
    }

    for (const plane of [...this.aircraft]) {
      plane.position = moveToward(plane.position, RUNWAY, plane.speed, elapsed);
      if (withinRadius(plane.position, RUNWAY, LAND_RADIUS)) {
        const result = landingResult(plane.cleared);
        if (result === 'landed') this.landed++;
        else this.missed++;
        this.score = scoreEvent(this.score, result);
        this.aircraft.splice(this.aircraft.indexOf(plane), 1);
        this.setNotice(result === 'landed' ? `Pouso confirmado: voo ${plane.id}!` : `Voo ${plane.id} sem autorização: aproximação perdida!`);
      }
    }

    this.phase = missionState(this.landed, this.missed, this.landed + this.missed, TARGET_LANDINGS, MAX_MISSES);
    if (this.phase !== 'active') {
      if (restartButton) restartButton.hidden = false;
      this.setNotice(this.phase === 'victory'
        ? 'MISSÃO CUMPRIDA! Use Jogar novamente ou pressione R.'
        : 'MISSÃO ENCERRADA! Use Jogar novamente ou pressione R.');
    }
    this.refresh();
    if (this.phase !== 'active') restartButton?.focus();
  }

  private refresh(): void {
    this.radar.clear();
    for (const plane of this.aircraft) {
      const x = plane.position.x, y = plane.position.y;
      const theta = Math.atan2(RUNWAY.y - y, RUNWAY.x - x);
      const points = [
        { x: x + Math.cos(theta) * 17, y: y + Math.sin(theta) * 17 },
        { x: x + Math.cos(theta + 2.5) * 13, y: y + Math.sin(theta + 2.5) * 13 },
        { x: x + Math.cos(theta - 2.5) * 13, y: y + Math.sin(theta - 2.5) * 13 }
      ];
      this.radar.fillStyle(plane.cleared ? 0x56eaa2 : 0xffc75f);
      this.radar.fillPoints(points, true);
      this.radar.lineStyle(1, 0x75bddd, 0.35);
      this.radar.lineBetween(x, y, RUNWAY.x, RUNWAY.y);
      this.radar.lineStyle(1, plane.cleared ? 0x56eaa2 : 0xffc75f, 0.45);
      this.radar.strokeCircle(x, y, 24);
    }
    const next = this.phase === 'active' && !this.paused ? this.pendingAircraft()[0] : undefined;
    const nextWarning = !this.started ? 'AGUARDANDO INÍCIO' : this.paused ? 'PARTIDA EM PAUSA' : next
      ? `AUTORIZAÇÃO PENDENTE: VOO ${next.plane.id} EM ${next.eta.toFixed(1)}s`
      : 'NENHUM VOO AGUARDANDO AUTORIZAÇÃO';
    restartActiveButton.hidden = !this.started || this.phase !== 'active';
    pauseButton.disabled = this.phase !== 'active';
    setText(pauseButton, !this.started ? 'Iniciar partida' : this.paused ? 'Continuar partida' : 'Pausar partida');
    authorizeButton.disabled = !next;
    setText(authorizeButton, this.phase !== 'active' ? 'Partida encerrada'
      : !this.started ? 'Aguardando início' : this.paused ? 'Partida pausada' : next ? `Autorizar voo ${next.plane.id}` : 'Nenhum voo pendente');
    setText(gameSummary, `Pousos ${this.landed}/${TARGET_LANDINGS} · Incidentes ${this.missed}/${MAX_MISSES} · Pontos ${this.score.points} · Sequência x${this.score.streak} · Voos em radar ${this.aircraft.length}`);
    this.hud.setText([
      `POUSOS ${this.landed} / ${TARGET_LANDINGS}`,
      `INCIDENTES ${this.missed} / ${MAX_MISSES}`,
      `PONTOS ${this.score.points} | SEQUÊNCIA x${this.score.streak}`,
      `VOOS EM RADAR ${this.aircraft.length}`,
      nextWarning
    ]);
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  audio: { noAudio: true },
  backgroundColor: '#071e30',
  width: W,
  height: H,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: AirportScene
});
