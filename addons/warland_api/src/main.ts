// Punto de entrada del coordinador de Warland API.
import { wireCoordinator } from './core/wire.js';
import { createBedrockHost, newBootId } from './bedrock/Coordinator.js';
import { registerDiagnostic } from './bedrock/Diagnostic.js';
import { registerBench } from './bedrock/Bench.js';

// El diagnóstico lee este objeto: coordinator.snapshot() y errors().
export const wired = wireCoordinator(createBedrockHost(), { bootId: newBootId() });

// Consumidor de ejemplo (dogfooding): usa la SDK y convive con el coordinador por scriptEvent.
registerDiagnostic(wired);

// 0.2.0: interfaz demo (consumidor real con la SDK, ruta solo-marca) y banco de pruebas /scriptevent warland_ui:test.
registerBench(wired);
