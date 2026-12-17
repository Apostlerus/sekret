import type { Entry, Scope } from "@/shared/api";

// Вкладка над списком: все записи, только общие или только личные
export type ScopeFilter = "all" | Scope;

export const matches = (e: Entry, scope: ScopeFilter, query: string) => {
  if (scope !== "all" && e.scope !== scope) return false;
  const q = query.trim().toLowerCase();
  if (!q) return true;
  // Ищем и по своим полям: по названию поля, а у открытых полей — и по значению
  const fields = e.fields
    .map((f) => (f.secret ? f.name : `${f.name} ${f.value}`))
    .join(" ");
  return `${e.title} ${e.site} ${e.login} ${fields}`.toLowerCase().includes(q);
};

export const countBy = (entries: Entry[]) => ({
  all: entries.length,
  shared: entries.filter((e) => e.scope === "shared").length,
  personal: entries.filter((e) => e.scope === "personal").length,
});
