// Punto de entrada del coordinador de Warland UI.
import { wireCoordinator } from './core/wire.js';
import { createBedrockHost, newBootId } from './bedrock/Coordinator.js';
import { registerDiagnostic } from './bedrock/Diagnostic.js';

// El diagnóstico lee este objeto: coordinator.snapshot() y errors().
export const wired = wireCoordinator(createBedrockHost(), { bootId: newBootId() });

// Consumidor de ejemplo (dogfooding): usa la SDK y convive con el coordinador por scriptEvent.
registerDiagnostic(wired);
