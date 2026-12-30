import { useCallback, useEffect, useRef, useState } from "react";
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
  Shield as Loop,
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
import { gatePads } from "./controller";
import { survivalStage, stageMap } from "./session";
import { useMenu } from "./menu";
import { blank, keys, launch } from "./game";
import { heroes, powers } from "./rules";
import { maps, worlds, worldLevels } from "./maps";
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
    [survivalRecords, setSurvivalRecords] = useState(false),
    [world, view] = useState(0),
    [h, show] = useState(blank),
    [full, expand] = useState(false),
    [screenHint, hint] = useState(false),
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
  const stop = useCallback(() => {
    keys.clear();
    game.current?.destroy(true);
    game.current = null;
    go("Inicio");
  }, []);
  const pause = useCallback(() => {
    if (game.current) {
      keys.clear();
      game.current.scene.pause("stage");
      go("Pausa");
    }
  }, []);
  const resume = useCallback(() => {
    gatePads();
    game.current?.scene.resume("stage");
    go("Juego");
  }, []);
  function start(n: number, profile = p) {
    game.current?.destroy(true);
    keys.clear();
    gatePads();
    if (n < 0) {
      profile = { ...profile, survivalArena: stageMap(n) };
      update(profile);
    }
    select(n);
    show(blank);
    go("Juego");
    game.current = launch(
      host.current!,
      n,
      coop,
      profile,
      show,
      (data, won) => {
        const next = result(
          profile,
          n,
          won,
          data.score,
          data.kills,
          data.best,
          data.star,
          data.wave,
        );
        update(next);
        if (won && n >= 0 && n + 1 < maps.length) {
          start(n + 1, next);
          return;
        }
        show(data);
        go(won ? "Victoria" : "Derrota");
      },
    );
  }
  useMenu(page, pause, resume, stop);
  const menu = (two: boolean, infinite = false) => {
    pair(two);
    const arena = stageMap(p.survivalArena);
    select(infinite ? survivalStage(arena) : p.open - 1);
    view(maps[infinite ? arena : p.open - 1].world);
    go(infinite ? "Supervivencia" : "Campaña");
  };
  const touch = (code: string, icon: React.ReactNode) => (
    <button
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        keys.add(code);
      }}
      tabIndex={-1}
      aria-label={
        (
          {
            KeyA: "Izquierda",
            KeyD: "Derecha",
            KeyS: "Bajar",
            KeyW: "Saltar",
            KeyF: "Disparar",
          } as Record<string, string>
        )[code]
      }
      onLostPointerCapture={() => keys.delete(code)}
      onPointerCancel={() => keys.delete(code)}
    >
      {icon}
    </button>
  );
  const scores = page === "Récords",
    campaign = page === "Campaña",
    infinite = page === "Supervivencia",
    arenaMode = infinite || (scores && survivalRecords);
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
              Supervivencia
            </button>
          </nav>
          <header>
            <button
              title="Sonido"
              aria-label="Sonido"
              aria-pressed={p.sound}
              onClick={() => update({ ...p, sound: !p.sound })}
            >
              {p.sound ? <Volume2 /> : <VolumeX />}
            </button>
            <button
              title="Ajustes"
              aria-label="Ajustes"
              onClick={() => go("Ajustes")}
            >
              <Settings />
            </button>
            {document.fullscreenEnabled && (
              <button
                title="Pantalla completa"
                aria-label={
                  full ? "Salir de pantalla completa" : "Pantalla completa"
                }
                onClick={async () => {
                  try {
                    if (full) await document.exitFullscreen();
                    else await document.documentElement.requestFullscreen();
                    hint(false);
                  } catch {
                    hint(true);
                    window.setTimeout(() => hint(false), 4000);
                  }
                }}
              >
                {full ? <Minimize /> : <Maximize />}
              </button>
            )}
          </header>
          <footer>
            <button
              onClick={() => {
                setSurvivalRecords(false);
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
          <small className="menu-hints">
            Flechas / cruceta · Enter / A · Esc / B
          </small>
        </>
      ) : page === "Juego" ? (
        <>
          <div className="hud">
            {level < 0
              ? "Oleada " + h.wave + " · P" + (stageMap(level) + 1)
              : "Nivel " + (level + 1)}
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
            {h.boss}
            <button
              title="Pausa"
              aria-label="Pausa"
              tabIndex={-1}
              onClick={pause}
            >
              <Pause />
            </button>
          </div>
          {h.power.length > 0 && (
            <div className="power-hud" aria-label="Potenciadores activos">
              {h.power.map(({ id, player, remaining }) => (
                <div
                  className="power-badge"
                  key={player + "-" + id}
                  style={{ borderColor: powers[id].css, color: powers[id].css }}
                >
                  <i style={{ backgroundColor: powers[id].css }} />
                  {coop ? (player === 0 ? "J1 " : "J2 ") : ""}
                  {powers[id].name} ·{" "}
                  {remaining < 0 ? "Hasta perder un corazón" : remaining + "s"}
                </div>
              ))}
            </div>
          )}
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
            campaign || scores || infinite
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
          <section
            role="dialog"
            aria-modal="true"
            aria-label={page}
            className={arenaMode ? "survival-panel" : ""}
          >
            <button
              className="close"
              title="Cerrar"
              aria-label="Cerrar"
              onClick={page === "Pausa" ? resume : stop}
            >
              <X />
            </button>
            <h1>
              {campaign && coop
                ? "Cooperativo"
                : page === "Victoria" && level === maps.length - 1
                  ? "¡Aurora conquistada!"
                  : page === "Derrota" && level < 0
                    ? "Oleada " + h.wave
                    : page}
            </h1>
            {scores && (
              <div className="row">
                <button
                  className={!survivalRecords ? "chosen" : ""}
                  onClick={() => {
                    setSurvivalRecords(false);
                    select(worldLevels[world][0]);
                  }}
                >
                  Campaña
                </button>
                <button
                  className={survivalRecords ? "chosen" : ""}
                  onClick={() => {
                    setSurvivalRecords(true);
                    select(survivalStage(worldLevels[world][0]));
                  }}
                >
                  Supervivencia
                </button>
              </div>
            )}
            {(campaign || scores || infinite) && (
              <>
                <div className="row">
                  <button
                    title="Mundo anterior"
                    aria-label="Mundo anterior"
                    data-world="previous"
                    disabled={!world}
                    onClick={() => {
                      view(world - 1);
                      select(
                        arenaMode
                          ? survivalStage(worldLevels[world - 1][0])
                          : worldLevels[world - 1][0],
                      );
                    }}
                  >
                    <ChevronLeft />
                  </button>
                  {world + 1}. {worlds[world]}
                  <button
                    title="Mundo siguiente"
                    aria-label="Mundo siguiente"
                    data-world="next"
                    disabled={world === worlds.length - 1}
                    onClick={() => {
                      view(world + 1);
                      select(
                        arenaMode
                          ? survivalStage(worldLevels[world + 1][0])
                          : worldLevels[world + 1][0],
                      );
                    }}
                  >
                    <ChevronRight />
                  </button>
                </div>
                <div className={"levels" + (arenaMode ? " arena-grid" : "")}>
                  {worldLevels[world].map((n) => (
                    <button
                      key={n}
                      className={
                        (arenaMode ? "arena-card " : "") +
                        ((arenaMode ? survivalStage(n) : n) === level
                          ? "chosen"
                          : "")
                      }
                      aria-label={
                        arenaMode
                          ? "Pantalla " + (n + 1)
                          : "Seleccionar nivel " + (n + 1)
                      }
                      aria-pressed={
                        (arenaMode ? survivalStage(n) : n) === level
                      }
                      data-arena={arenaMode ? n : undefined}
                      disabled={!scores && !infinite && n >= p.open}
                      onClick={() => select(arenaMode ? survivalStage(n) : n)}
                    >
                      {arenaMode ? (
                        <>
                          <svg
                            viewBox="0 0 800 450"
                            style={{
                              backgroundImage:
                                "url(/bg" + maps[n].world + ".webp)",
                            }}
                            aria-hidden="true"
                          >
                            {maps[n].ledges.map((l, i) => (
                              <rect
                                key={i}
                                x={l.x}
                                y={l.y}
                                width={l.w}
                                height={18}
                                rx={4}
                                fill="#e1fbff"
                              />
                            ))}
                            {maps[n].hazards.map((x, i) => (
                              <path
                                key={i}
                                d={`M${x - 10} 420 L${x} 395 L${x + 10} 420Z`}
                                fill="#ff656a"
                              />
                            ))}
                          </svg>
                          <b>{n + 1}</b>
                        </>
                      ) : (
                        <>
                          {!scores && n >= p.open ? <Lock /> : n + 1}
                          {p.stars.includes(n) && <Star fill="gold" />}
                        </>
                      )}
                    </button>
                  ))}
                </div>
              </>
            )}
            {scores && (
              <>
                <p>
                  {level < 0
                    ? "Pantalla " + (stageMap(level) + 1)
                    : "Nivel " + (level + 1)}{" "}
                  ·{" "}
                  {p.scores[level]
                    ?.map((s, i) => "#" + (i + 1) + " " + s)
                    .join("   ") || "Sin partidas"}
                </p>
                <small>
                  {level < 0 && p.survivalWaves[level]
                    ? "Oleada máxima " + p.survivalWaves[level] + " · "
                    : ""}
                  {p.games} partidas · {p.kills} bajas · Combo ×{p.combo} · ★{" "}
                  {p.stars.length}/{maps.length}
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
                      aria-label={name}
                      aria-pressed={p.hero === i}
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
                  disabled={!infinite && level >= p.open}
                  onClick={() => start(level)}
                >
                  <Play fill="currentColor" />
                  {infinite
                    ? "Empezar · Pantalla " + (stageMap(level) + 1)
                    : "Nivel " + (level + 1)}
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
                  Menús · Flechas, WASD, cruceta o palanca.
                  <br />
                  Enter, espacio o A para aceptar. Esc o B para volver.
                  <br />
                  Q/E o LB/RB para cambiar de mundo.
                  <br />
                  <br />
                  Muévete con A/D, flechas o palanca. Baja con S o ↓.
                  <br />
                  Salta con W, ↑, espacio o A del mando.
                  <br />
                  Dispara con F, Z o X. Pausa con Esc o Start.
                </p>
                <p>
                  Congela a cada rival. Empuja la bola desde un lado o dispárale
                  para ponerla a rodar. Si aterrizas encima, la bola y tú
                  saltáis. Al cruzarte con una bola rodando, te arrastra; salta
                  para salir. Las bolas rebotan tres veces. Salta los pinchos
                  cuando veas «!» y esquiva las ráfagas de fuego.
                </p>
                <small>Las pociones duran hasta perder un corazón.</small>
                <p className="power-help">
                  {powers.map((power, id) => (
                    <span key={power.key} style={{ color: power.css }}>
                      ●{" "}
                      {
                        [
                          "Rojo: más velocidad",
                          "Azul: doble congelación",
                          "Amarillo: alcance mayor",
                        ][id]
                      }
                    </span>
                  ))}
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
                  <button className="primary" onClick={() => start(level)}>
                    Volver a jugar
                  </button>
                )}
                {level < 0 && page !== "Pausa" && (
                  <button
                    onClick={() => {
                      game.current?.destroy(true);
                      game.current = null;
                      menu(false, true);
                    }}
                  >
                    Cambiar pantalla
                  </button>
                )}
                <button onClick={stop}>Menú principal</button>
              </>
            )}
          </section>
        </div>
      )}
      {screenHint && page === "Inicio" && (
        <aside>
          El navegador requiere Enter o un toque para activar la pantalla
          completa.
        </aside>
      )}
      {error && <aside>No se pudo guardar en este dispositivo</aside>}
    </main>
  );
}
