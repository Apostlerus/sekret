import { useState } from "react";
import { FieldsEditor, filledFields } from "@/entities/entry";
import { useVault } from "@/entities/vault";
import { api, type Entry, type Field } from "@/shared/api";
import {
  Button,
  Dialog,
  DialogActions,
  Input,
  KeyIcon,
  PasswordInput,
  Text,
  useToast,
} from "@/shared/ui";
import s from "./EditEntry.module.css";

// «Изменить»: название, сайт, логин, пароль и свои поля записи. Прежние значения остаются в истории
export function EditEntry({ entry }: { entry: Entry }) {
  const { refresh } = useVault();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(entry);
  const [fields, setFields] = useState<Field[]>(entry.fields);

  const start = () => {
    setForm(entry);
    setFields(entry.fields);
    setOpen(true);
  };
  const set =
    (key: "title" | "site" | "login" | "password") =>
    (e: { target: { value: string } }) =>
      setForm({ ...form, [key]: e.target.value });

  return (
    <>
      <Button
        size="s"
        variant="ghost"
        icon={<KeyIcon />}
        onClick={start}
        data-role="change"
      >
        Изменить
      </Button>
      {open && (
        <Dialog
          title={"Изменить: " + entry.title}
          onClose={() => setOpen(false)}
          wide
        >
          <Text tone="muted" size="s">
            Прежние значения останутся в истории записи.
          </Text>
          <form
            className={s.form}
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const { title, site, login, password } = form;
                await api.put({
                  id: entry.id,
                  scope: entry.scope,
                  title,
                  site,
                  login,
                  password,
                  fields: filledFields(fields),
                });
                setOpen(false);
                await refresh();
              } catch (err) {
                toast(String(err));
              }
            }}
          >
            <div className={s.grid}>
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
                autoFocus
                name="password"
                placeholder="Пароль"
                value={form.password}
                onChange={set("password")}
              />
            </div>
            <FieldsEditor fields={fields} onChange={setFields} />
            <DialogActions>
              <Button variant="ghost" onClick={() => setOpen(false)}>
                Отмена
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={!form.title.trim()}
                data-role="save"
              >
                Сохранить
              </Button>
            </DialogActions>
          </form>
        </Dialog>
      )}
    </>
  );
}
