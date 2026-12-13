import type { Player } from "@minecraft/server";
import { back, choose, type MenuAction } from "./SportsForm.js";

type Step = readonly [label: string, icon: string, detail: string];

const lockerSteps: readonly Step[] = [
  ["Abrir la puerta", "locker_guide", "Entra al vestidor y toca una taquilla cerrada."],
  ["Guardar o retirar", "locker_storage", "Toca el cofre inferior. Todas las taquillas abren tu mismo inventario personal de Ender."],
  ["Cerrar la taquilla", "locker_close", "Sal del inventario y toca la repisa de arriba para cerrar la puerta."]
];

const jerseySteps: readonly Step[] = [
  ["Preparar el uniforme", "practice", "Dentro del estadio, deja libre la ranura del pecho."],
  ["Elegir el color", "global_team", "Abre Fútbol o Ultimate Frisbee. En Práctica y controles, toca Equipo global de práctica y elige Rojo o Azul."],
  ["Ver o quitar la camiseta", "team_neutral", "Usa la tercera persona para ver tu camiseta. Para quitártela en práctica, vuelve a Equipo global de práctica y elige Quitar equipo global."]
];

function matchSteps(byField: boolean, teams: boolean): readonly Step[] {
  const enter = "Abre Buscar partido, elige una cancha en juego, toca Unirme y elige equipo.";
  const leave = "Abre Mi partido, toca Salir del partido y confirma tu salida.";
  return [
    ["Entrar en fútbol", "soccer", teams ? enter : "Abre Fútbol y toca Buscar partido para consultar el marcador. Los equipos por cancha están desactivados."],
    ["Salir de fútbol", "leave", teams ? leave : "Con los equipos por cancha desactivados, puedes salir de la ficha con Volver."],
    ["Entrar en Ultimate", "ultimate", byField ? enter : "Abre Ultimate Frisbee y toca Partido mundial. Elige Unirme o, si está cerrado, Abrir y unirme."],
    ["Salir de Ultimate", "participation", byField ? leave : "Desde Partido mundial, toca Ver mi participación. Elige Salir del partido y confirma."]
  ];
}

async function showGuide(player: Player, title: string, steps: readonly Step[]) {
  let selected = 0;
  const buttons: MenuAction<string>[] = steps.map(([label, icon], index) => [
    String(index), label, icon
  ]);
  while (player.isValid()) {
    const [label, , detail] = steps[selected];
    const selection = await choose(player, title,
      `${selected + 1}. ${label}\n\n${detail}`, [...buttons, back]);
    if (selection === "back" || selection === "close") return selection;
    selected = Number(selection);
  }
  return "close";
}

export async function showFirstSteps(player: Player, ultimateByField: () => boolean, soccerTeams: () => boolean) {
  while (player.isValid()) {
    const topic = await choose(player, "Primeros pasos", "Elige una guía. Dentro, toca una acción para ver cómo se hace.", [
      ["locker", "Usar mi taquilla", "locker_guide"],
      ["jersey", "Elegir mi camiseta de práctica", "global_team"],
      ["match", "Entrar o salir de un partido", "participation"], back
    ]);
    if (topic === "back" || topic === "close") return topic;
    const result = topic === "locker" ? await showGuide(player, "Mi taquilla", lockerSteps)
      : topic === "jersey" ? await showGuide(player, "Mi camiseta", jerseySteps)
      : await showGuide(player, "Mi partido", matchSteps(ultimateByField(), soccerTeams()));
    if (result === "close") return result;
  }
  return "close";
}

export async function showSoundSamples(player: Player) {
  while (player.isValid()) {
    const sample = await choose(player, "Muestras de sonido", "Toca una jugada para escucharla. Solo tú oyes la muestra.", [
      ["warland.sport.disc_throw", "Lanzamiento de frisbee", "ultimate"], ["warland.sport.ball_kick", "Chute de balón", "soccer"],
      ["warland.preview.point", "Punto", "sound_point"], ["warland.preview.catch", "Captura", "sound_catch"],
      ["warland.preview.deflection", "Desvío", "sound_deflection"], ["warland.preview.foul", "Falta", "sound_foul"], back
    ]);
    if (sample === "back" || sample === "close") return sample;
    player.playSound(sample, { volume: 0.8 });
  }
  return "close";
}
