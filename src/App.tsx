import { useEffect, useRef, useState } from "react";
import {
  Volume2,
  VolumeX,
  Settings,
  Maximize,
  Minimize,
  Trophy,
  Gamepad2,
  Play,
  Users,
  Infinity as Loop,
  ChevronLeft,
  ChevronRight,
  Lock,
  Star,
  Pause,
  Heart,
  Skull,
  ArrowUp,
  Snowflake,
  X,
  Check,
  ArrowDown,
} from "lucide-react";
import { load, save, result, initial, type Profile } from "./save";
import { blank, keys, launch } from "./game";
import { heroes } from "./rules";
import { worlds } from "./maps";
import { tone } from "./audio";
import "@fontsource/lilita-one/latin-400.css";
import "@fontsource/nunito/latin-800.css";
import "./App.css";

const flakes = Array.from({ length: 64 }, (_, i) => (
  <i
    key={i}
    style={{
      left: ((i * 67) % 100) + "%",
      animationDelay: -i * 0.71 + "s",
      animationDuration: 6 + (i % 10) + "s",
      width: 0.13 + (i % 4) * 0.07 + "cqw",
    }}
  />
));
function Logo() {
  return (
    <svg className="logo" viewBox="0 0 760 194" aria-label="Nubo & Bruma">
      <defs>
        <linearGradient id="ice" x2="0" y2="1">
          <stop offset=".44" stopColor="white" />
          <stop offset=".49" stopColor="#dbfbff" />
          <stop offset="1" stopColor="#77dfff" />
        </linearGradient>
        <path id="curve" d="M20 154 Q380 54 740 154" />
      </defs>
      {["#081851", "#0b3272", "#3b9bea", "#10265f", "url(#ice)"].map(
        (color, i) => (
          <text
            key={i}
            dy={[15, 9, 7, 0, 0][i]}
            fill={color}
            stroke={color}
            strokeWidth={[23, 22, 17, 14, 0][i]}
            strokeLinejoin="round"
            textAnchor="middle"
            fontSize="111"
            letterSpacing="-2"
          >
            <textPath href="#curve" startOffset="50%">
              Nubo
              <tspan fontSize="78" fill={i === 4 ? "#ffcf38" : color}>
                {" "}
                &amp;{" "}
              </tspan>
              Bruma
            </textPath>
          </text>
        ),
      )}
      {[
        [40, 72],
        [301, 27],
        [715, 78],
        [620, 34],
      ].map(([x, y], i) => (
        <path
          key={x}
          transform={
            "translate(" + x + " " + y + ") scale(" + (i % 2 ? 0.54 : 1) + ")"
          }
          fill="#fff394"
          d="M0 -18L4 -4 15 0 4 4 0 18 -4 4 -15 0 -4 -4Z"
        />
      ))}
    </svg>
  );
}
export default function App() {
  const [p, set] = useState(initial),
    [page, go] = useState("Inicio"),
    [level, select] = useState(0),
    [coop, pair] = useState(false),
    [world, view] = useState(0),
    [h, show] = useState(blank),
    [full, expand] = useState(false),
    [error, warn] = useState(false);
  const host = useRef<HTMLDivElement>(null),
    game = useRef<ReturnType<typeof launch> | null>(null);
  const playing = ["Juego", "Pausa", "Victoria", "Derrota"].includes(page);
  function update(next: Profile) {
    set(next);
    void save(next).catch(() => warn(true));
  }
  useEffect(() => {
    load()
      .then(set)
      .catch(() => warn(true));
    const change = () => expand(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);
  function stop() {
    keys.clear();
    game.current?.destroy(true);
    game.current = null;
    go("Inicio");
  }
  function pause() {
    if (game.current) {
      keys.clear();
      game.current.scene.pause("stage");
      go("Pausa");
    }
  }
  function resume() {
    game.current?.scene.resume("stage");
    go("Juego");
  }
  function start(n: number) {
    game.current?.destroy(true);
    keys.clear();
    select(n);
    show(blank);
    go("Juego");
    game.current = launch(
      host.current!,
      n,
      coop,
      p,
      show,
      pause,
      (data, won) => {
        show(data);
        update(result(p, n, won, data.score, data.kills, data.best, data.star));
        go(won ? "Victoria" : "Derrota");
      },
    );
  }
  useEffect(() => {
    let frame = 0,
      held = true;
    const back = () =>
      page === "Juego" ? pause() : page === "Pausa" ? resume() : stop();
    function press(e: KeyboardEvent) {
      if (e.code === "Escape" && !e.repeat) back();
      else if (page === "Juego") {
        e.preventDefault();
        keys.add(e.code);
      } else if (e.code.startsWith("Arrow")) {
        e.preventDefault();
        focusNext(["ArrowRight", "ArrowDown"].includes(e.code) ? 1 : -1);
      }
    }
    function focusNext(d: number) {
      const list = Array.from(
        document.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"),
      ).filter((b) => b.offsetWidth);
      list[
        (list.indexOf(document.activeElement as HTMLButtonElement) +
          d +
          list.length) %
          list.length
      ]?.focus();
    }
    const release = (e: KeyboardEvent) => keys.delete(e.code);
    function poll() {
      const pad = Array.from(navigator.getGamepads?.() ?? []).find(Boolean);
      if (pad) {
        const b = (i: number) => pad.buttons[i]?.pressed;
        const d =
          b(12) || b(14) || pad.axes.some((a) => a < -0.6)
            ? -1
            : b(13) || b(15) || pad.axes.some((a) => a > 0.6)
              ? 1
              : 0;
        if (!held) {
          if (d) focusNext(d);
          else if (b(1)) back();
          else if (b(9) && page === "Pausa") resume();
          else if (b(0))
            ((document.activeElement as HTMLButtonElement)?.tagName === "BUTTON"
              ? (document.activeElement as HTMLButtonElement)
              : document.querySelector<HTMLButtonElement>(".primary")
            )?.click();
        }
        held = !!(d || b(0) || b(1) || b(9));
      }
      frame = requestAnimationFrame(poll);
    }
    if (page !== "Juego") poll();
    const blur = () => {
      if (page === "Juego") pause();
    };
    window.addEventListener("blur", blur);
    window.addEventListener("keydown", press);
    window.addEventListener("keyup", release);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("blur", blur);
      window.removeEventListener("keydown", press);
      window.removeEventListener("keyup", release);
    };
  }, [page]);
  const menu = (two: boolean, infinite = false) => {
    pair(two);
    select(infinite ? -1 : p.open - 1);
    view(Math.floor((p.open - 1) / 10));
    go(infinite ? "Infinito" : "Campaña");
  };
  const touch = (code: string, icon: React.ReactNode) => (
    <button
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        keys.add(code);
      }}
      onLostPointerCapture={() => keys.delete(code)}
    >
      {icon}
    </button>
  );
  const scores = page === "Récords",
    campaign = page === "Campaña",
    infinite = page === "Infinito";
  return (
    <main
      className={playing ? "playing" : ""}
      onClickCapture={(e) => {
        if (p.sound && (e.target as Element).closest("button") && !playing)
          tone(430);
      }}
    >
      <div ref={host} className="game" hidden={!playing} />
      {p.fx && <div className="snow">{flakes}</div>}
      {page === "Inicio" ? (
        <>
          <Logo />
          <nav>
            <button className="primary" onClick={() => menu(false)}>
              <Play fill="currentColor" />
              Jugar
            </button>
            <button onClick={() => menu(true)}>
              <Users />
              Cooperativo
            </button>
            <button onClick={() => menu(false, true)}>
              <Loop />
              Infinito
            </button>
          </nav>
          <header>
            <button
              title="Sonido"
              onClick={() => update({ ...p, sound: !p.sound })}
            >
              {p.sound ? <Volume2 /> : <VolumeX />}
            </button>
            <button title="Ajustes" onClick={() => go("Ajustes")}>
              <Settings />
            </button>
            {document.fullscreenEnabled && (
              <button
                title="Pantalla completa"
                onClick={() =>
                  full
                    ? document.exitFullscreen()
                    : document.documentElement.requestFullscreen()
                }
              >
                {full ? <Minimize /> : <Maximize />}
              </button>
            )}
          </header>
          <footer>
            <button
              onClick={() => {
                view(0);
                select(0);
                go("Récords");
              }}
            >
              <Trophy color="#ffd949" />
              Récords
            </button>
            <button onClick={() => go("Controles")}>
              <Gamepad2 />
              Controles
            </button>
          </footer>
        </>
      ) : page === "Juego" ? (
        <>
          <div className="hud">
            {level < 0 ? "Oleada " + h.wave : "Nivel " + (level + 1)}
            {h.hp.map((n, i) => (
              <span key={i}>
                <Heart fill={i ? "#68eeff" : "#ff5164"} /> {n}
              </span>
            ))}
            {String(h.score).padStart(6, "0")} {h.combo > 1 && "×" + h.combo}{" "}
            {h.star && "⭐"}{" "}
            <span>
              <Skull />
              {h.left}
            </span>{" "}
            {h.boss} {h.power}
            <button title="Pausa" onClick={pause}>
              <Pause />
            </button>
          </div>
          <div className="touch">
            {touch("KeyA", <ChevronLeft />)}
            {touch("KeyD", <ChevronRight />)}
            {touch("KeyS", <ArrowDown />)}
            <b />
            {touch("KeyW", <ArrowUp />)}
            {touch("KeyF", <Snowflake />)}
          </div>
        </>
      ) : (
        <div
          className="veil"
          style={
            campaign || scores
              ? {
                  backgroundImage:
                    "linear-gradient(#04113a55,#04113a88),url(/bg" +
                    world +
                    ".webp)",
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }
              : {}
          }
        >
          <section>
            <button
              className="close"
              title="Cerrar"
              onClick={page === "Pausa" ? resume : stop}
            >
              <X />
            </button>
            <h1>
              {campaign && coop
                ? "Cooperativo"
                : page === "Victoria" && level === 49
                  ? "¡Cumbre conquistada!"
                  : page === "Derrota" && level < 0
                    ? "Oleada " + h.wave
                    : page}
            </h1>
            {(campaign || scores) && (
              <>
                <div className="row">
                  <button
                    disabled={!world}
                    onClick={() => {
                      view(world - 1);
                      select(world * 10 - 10);
                    }}
                  >
                    <ChevronLeft />
                  </button>
                  {world + 1}. {worlds[world]}
                  <button
                    disabled={world === 4}
                    onClick={() => {
                      view(world + 1);
                      select(world * 10 + 10);
                    }}
                  >
                    <ChevronRight />
                  </button>
                </div>
                <div className="levels">
                  {Array.from({ length: 10 }, (_, i) => world * 10 + i).map(
                    (n) => (
                      <button
                        key={n}
                        className={n === level ? "chosen" : ""}
                        disabled={!scores && n >= p.open}
                        onClick={() => select(n)}
                      >
                        {!scores && n >= p.open ? <Lock /> : n + 1}
                        {p.stars.includes(n) && <Star fill="gold" />}
                      </button>
                    ),
                  )}
                </div>
              </>
            )}
            {scores && (
              <>
                <button
                  className={level < 0 ? "chosen" : ""}
                  onClick={() => select(-1)}
                >
                  Infinito
                </button>
                <p>
                  {level < 0 ? "Infinito" : "Nivel " + (level + 1)} ·{" "}
                  {p.scores[level]
                    ?.map((s, i) => "#" + (i + 1) + " " + s)
                    .join("   ") || "Sin partidas"}
                </p>
                <small>
                  {p.games} partidas · {p.kills} bajas · Combo ×{p.combo} · ★{" "}
                  {p.stars.length}/50
                </small>
              </>
            )}
            {(campaign || infinite) && (
              <>
                <div className="row">
                  {heroes.map((name, i) => (
                    <button
                      key={i}
                      className={p.hero === i ? "chosen" : ""}
                      onClick={() => update({ ...p, hero: i })}
                    >
                      <span
                        className="portrait"
                        style={{ backgroundImage: "url(/" + name + ".png)" }}
                      />
                      {name}
                      {p.hero === i && <Check />}
                    </button>
                  ))}
                </div>
                {coop && (
                  <small>
                    J1 {heroes[p.hero]} · J2 {heroes[1 - p.hero]} · Conecta uno
                    o dos mandos
                  </small>
                )}
                <button
                  className="primary"
                  disabled={level >= p.open}
                  onClick={() => start(level)}
                >
                  <Play fill="currentColor" />
                  {infinite ? "Empezar" : "Nivel " + (level + 1)}
                </button>
              </>
            )}
            {page === "Ajustes" && (
              <>
                {(["sound", "fx", "quality"] as const).map((k, i) => (
                  <button
                    key={k}
                    onClick={() =>
                      update({
                        ...p,
                        [k]:
                          k === "quality" ? (p.quality === 1 ? 1.5 : 1) : !p[k],
                      })
                    }
                  >
                    {["Sonido", "Efectos", "Resolución"][i]} ·{" "}
                    {i === 2
                      ? p.quality === 1
                        ? "800 × 450"
                        : "1200 × 675"
                      : p[k]
                        ? "Sí"
                        : "No"}
                  </button>
                ))}
              </>
            )}
            {page === "Controles" && (
              <>
                <p>
                  Muévete con A/D, flechas o palanca. Baja con S o ↓.
                  <br />
                  Salta con W, ↑, espacio o A del mando.
                  <br />
                  Dispara con F, Z o X. Pausa con Esc o Start.
                </p>
                <p>
                  Congela a cada rival y empuja la bola al tocarla o dispararle.
                  Encadena bajas antes de 2 segundos. Evita las rocas rojas.
                </p>
                <small>
                  ★ Busca las estrellas y explora los rincones altos.
                  <br />
                  Cada 2500 puntos ganas una vida.
                </small>
              </>
            )}
            {playing && (
              <>
                <p>
                  {h.score} puntos · Combo ×{h.best} · {h.kills} bajas
                </p>
                {page === "Pausa" ? (
                  <button className="primary" onClick={resume}>
                    Continuar
                  </button>
                ) : (
                  <button
                    className="primary"
                    onClick={() =>
                      start(
                        page === "Victoria" && level < 49 ? level + 1 : level,
                      )
                    }
                  >
                    {page === "Victoria" && level < 49
                      ? "Siguiente nivel"
                      : "Volver a jugar"}
                  </button>
                )}
                <button onClick={stop}>Menú principal</button>
              </>
            )}
          </section>
        </div>
      )}
      {error && <aside>No se pudo guardar en este dispositivo</aside>}
    </main>
  );
}
