import type { ReactNode } from "react";
import type { Entry } from "@/shared/api";
import { LetterBadge, Tag, Text } from "@/shared/ui";
import s from "./EntryRow.module.css";

// Строка записи: буква, название и «куда», логин, пароль, под ними свои поля. Что делать с ними, решают срезы
// выше: они передают готовые элементы в login, password, fields и actions
export function EntryRow({
  entry,
  login,
  password,
  fields,
  actions,
}: {
  entry: Entry;
  login: ReactNode;
  password: ReactNode;
  fields?: ReactNode;
  actions?: ReactNode;
}) {
  const personal = entry.scope === "personal";
  return (
    <div className={s.root} data-entry={entry.id}>
      <LetterBadge text={entry.title} personal={personal} />
      <div className={s.title}>
        <Text truncate className={s.name}>
          {entry.title}
        </Text>
        <Text tone="muted" size="s" truncate>
          {entry.site || "без адреса"}
          {" · "}
          {personal ? <Tag tone="personal">личное</Tag> : null} версия{" "}
          {entry.version} · {entry.by}
        </Text>
      </div>
      <div className={s.cell}>{login}</div>
      <div className={s.cell}>{password}</div>
      <div className={s.actions}>{actions}</div>
      {fields && <div className={s.fields}>{fields}</div>}
    </div>
  );
}
