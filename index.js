import { createRequire } from 'node:module';
import { isAbsolute, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { installDecisionGate } from './persistent-decision.js';

function hostModule(name) {
  const roots = [
    process.resourcesPath && join(process.resourcesPath, 'app.asar', 'dsh', 'package.json'),
    process.argv[1] && isAbsolute(process.argv[1]) && process.argv[1],
    import.meta.url,
  ];
  for (const root of roots.filter(Boolean)) {
    const resolve = createRequire(root);
    let path;
    try { path = resolve.resolve(name); } catch { continue; }
    return path;
  }
  throw new Error('Missing DSH host dependency: ' + name);
}

const z = createRequire(import.meta.url)(hostModule('@deepseek-ai/schemastery'));
export const Config = z.object({ persistentEnabled: z.boolean().default(false).volatile() });

export function apply(ctx, config) {
  ctx.inject(['agents', 'llm', 'goals', 'settings'], async scope => {
    const { appendPluginRecord } = await import(pathToFileURL(hostModule('@deepseek-ai/dsh-session-store')).href);
    if (typeof appendPluginRecord !== 'function') throw new Error('Persistent decisions require DSH plugin record support');
    installDecisionGate(scope, () => config.persistentEnabled.get(), appendPluginRecord);
  });
}
