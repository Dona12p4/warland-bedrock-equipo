// One adaptive Bedrock job, rather than one mandatory iteration per chunk job.
// Generators retain their original order, error handling and completion promises.
export function createTerrainQueue(system) {
  const queue = [];
  let running = false;
  return function enqueue(generator) {
    queue.push(generator);
    if (running) return;
    running = true;
    system.runJob((function* () {
      try {
        while (queue.length) {
          const current=queue.shift();
          try { yield* current; }
          catch (err) {
            // Chunk jobs reject their own promises. An unexpected exception
            // in a different generator must not strand the remaining jobs.
            console.warn('[UMBRAL] Error en tarea de terreno: '+String(err));
            yield;
          }
        }
      } finally {
        running = false;
      }
    })());
  };
}
