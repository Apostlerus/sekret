import type { Field } from "@/shared/api";
import {
  Button,
  CloseIcon,
  IconButton,
  Input,
  LockIcon,
  PasswordInput,
  PlusIcon,
} from "@/shared/ui";
import s from "./FieldsEditor.module.css";

// Свои поля записи в форме: название, значение, замок «скрытое» и удаление. «+ поле» добавляет строку.
// Новое поле скрытое: токены и ключи — самое частое, что сюда кладут
export function FieldsEditor({
  fields,
  onChange,
}: {
  fields: Field[];
  onChange: (fields: Field[]) => void;
}) {
  const set = (i: number, patch: Partial<Field>) =>
    onChange(fields.map((f, j) => (j === i ? { ...f, ...patch } : f)));
  return (
    <div className={s.root} data-role="fields">
      {fields.map((f, i) => (
        <div key={i} className={s.row} data-field={i}>
          <Input
            name="fieldName"
            placeholder="Поле, например Токен"
            value={f.name}
            onChange={(e) => set(i, { name: e.target.value })}
          />
          {f.secret ? (
            <PasswordInput
              name="fieldValue"
              placeholder="Значение"
              value={f.value}
              onChange={(e) => set(i, { value: e.target.value })}
            />
          ) : (
            <Input
              name="fieldValue"
              placeholder="Значение"
              value={f.value}
              onChange={(e) => set(i, { value: e.target.value })}
            />
          )}
          <IconButton
            label={
              f.secret
                ? "Скрытое поле: показывать точками"
                : "Открытое поле: показывать как есть"
            }
            aria-pressed={f.secret}
            className={f.secret ? s.on : s.off}
            onClick={() => set(i, { secret: !f.secret })}
            data-role="secret"
          >
            <LockIcon />
          </IconButton>
          <IconButton
            label="Убрать поле"
            onClick={() => onChange(fields.filter((_, j) => j !== i))}
            data-role="remove-field"
          >
            <CloseIcon />
          </IconButton>
        </div>
      ))}
      <div>
        <Button
          size="s"
          variant="ghost"
          icon={<PlusIcon />}
          onClick={() =>
            onChange([...fields, { name: "", value: "", secret: true }])
          }
          data-role="add-field"
        >
          поле
        </Button>
      </div>
    </div>
  );
}

// Поля, которые стоит сохранять: без пустых строк
export const filledFields = (fields: Field[]) =>
  fields
    .map((f) => ({ ...f, name: f.name.trim() }))
    .filter((f) => f.name || f.value);
