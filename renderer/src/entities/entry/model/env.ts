import type { Entry, Env } from '@/shared/api'

// Среда записи или null. Одно название у общей и личной среды — для окна одна среда: сравниваем по envKey
export const envOf = (e: Pick<Entry, 'scope' | 'tabs'>, envs: Env[]) => envs.find((v) => v.scope === e.scope && (e.tabs || []).includes(v.id)) ?? null
export const envKey = (env: Env) => env.name.toLowerCase()

// Прод — красным, чтобы не перепутать; стейдж — цветом скина. Переименованная среда цвет сохраняет
export const envTone = (env: Env) => (env.id === 'envprod' ? 'danger' : env.id === 'envstage' ? 'accent' : 'muted') as 'danger' | 'accent' | 'muted'

// Среды, которые есть у записей списка, с числом записей и по порядку; picked остаётся, даже если записей нет
export function envCounts(entries: Entry[], envs: Env[], picked: string | null) {
  const count = new Map<string, number>()
  for (const e of entries) {
    const env = envOf(e, envs)
    if (env) count.set(envKey(env), (count.get(envKey(env)) ?? 0) + 1)
  }
  const seen = new Set<string>()
  return envs
    .filter((v) => (count.has(envKey(v)) || envKey(v) === picked) && !seen.has(envKey(v)) && seen.add(envKey(v)))
    .map((env) => ({ env, key: envKey(env), count: count.get(envKey(env)) ?? 0 }))
}
