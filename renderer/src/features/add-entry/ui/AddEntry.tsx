import { useEffect, useState } from "react";
import { FieldsEditor, filledFields, type ScopeFilter } from "@/entities/entry";
import { useVault } from "@/entities/vault";
import { api, type Field, type Scope } from "@/shared/api";
import {
  Button,
  Input,
  PasswordInput,
  PlusIcon,
  Select,
  useToast,
} from "@/shared/ui";
import s from "./AddEntry.module.css";

const empty = { title: "", site: "", login: "", password: "" };

// Новая запись. Общая или личная: по умолчанию туда, где открыта вкладка; со вкладки «Все» — в общее
export function AddEntry({ tab }: { tab: ScopeFilter }) {
  const { refresh } = useVault();
  const toast = useToast();
  const [form, setForm] = useState(empty);
  // Свои поля сверх логина и пароля: токен, ключ API
  const [fields, setFields] = useState<Field[]>([]);
  const [scope, setScope] = useState<Scope>(
    tab === "personal" ? "personal" : "shared",
  );
  // Пароль после добавления снова под точками: поле пересоздаётся с новым ключом
  const [round, setRound] = useState(0);

  useEffect(() => setScope(tab === "personal" ? "personal" : "shared"), [tab]);

  const set = (key: keyof typeof empty) => (e: { target: { value: string } }) =>
    setForm({ ...form, [key]: e.target.value });

  return (
    <form
      className={s.root}
      data-role="add"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await api.put({ scope, ...form, fields: filledFields(fields) });
          setForm(empty);
          setFields([]);
          setRound(round + 1);
          await refresh();
        } catch (err) {
          toast(String(err));
        }
      }}
    >
      <div className={s.row}>
        <Input
          name="title"
          placeholder="Название"
          required
          value={form.title}
          onChange={set("title")}
        />
        <Input
          name="site"
          placeholder="Сайт"
          value={form.site}
          onChange={set("site")}
        />
        <Input
          name="login"
          placeholder="Логин"
          value={form.login}
          onChange={set("login")}
        />
        <PasswordInput
          key={round}
          name="password"
          placeholder="Пароль"
          value={form.password}
          onChange={set("password")}
        />
        <Select
          name="scope"
          title="Кто видит запись"
          value={scope}
          onChange={(e) => setScope(e.target.value as Scope)}
          options={[
            { value: "shared", label: "Общее" },
            { value: "personal", label: "Личное" },
          ]}
        />
        <Button type="submit" variant="primary" icon={<PlusIcon />}>
          Добавить
        </Button>
      </div>
      <FieldsEditor fields={fields} onChange={setFields} />
    </form>
  );
}
