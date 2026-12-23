import { t } from '@/shared/i18n'
import { useState, type ReactNode } from 'react'
import { SkinSwatch } from '@/features/switch-skin'
import {
  Banner,
  Button,
  Card,
  CopyIcon,
  Heading,
  IconButton,
  Input,
  PasswordInput,
  PlusIcon,
  Progress,
  saveSkin,
  SearchIcon,
  Select,
  SKINS,
  Tabs,
  Choice,
  InviteIcon,
  Tag,
  Text,
  currentSkin,
  type SkinId
} from '@/shared/ui'
import s from './KitPage.module.css'

// Витрина UI kit (npm run kit): все компоненты в выбранном скине. Сверху — переключатель скинов;
// ?skin=… в адресе ставит скин сразу (так снимаются превью всех скинов)
export function KitPage() {
  const [skin, setSkin] = useState<SkinId>(currentSkin)
  const [tab, setTab] = useState('all')
  const pick = (next: SkinId) => {
    saveSkin(next)
    setSkin(next)
  }
  return (
    <div className={s.root}>
      <Heading level={1}>UI kit Секретницы</Heading>

      <Section title="Скины">
        <div className={s.skins}>
          {SKINS.map((k) => (
            <SkinSwatch key={k.id} skin={k.id} title={t(k.title)} hint={k.hint} selected={k.id === skin} onClick={() => pick(k.id)} />
          ))}
        </div>
      </Section>

      <Section title="Button">
        <div className={s.row}>
          <Button variant="primary" icon={<PlusIcon />}>
            Добавить
          </Button>
          <Button>Пригласить</Button>
          <Button variant="ghost">Отмена</Button>
          <Button variant="danger">Отозвать</Button>
          <Button variant="risky">Отозвать доступ</Button>
          <Button size="s">Маленькая</Button>
          <Button size="l" variant="primary">
            Большая
          </Button>
          <Button disabled>Недоступна</Button>
          <IconButton label="Скопировать">
            <CopyIcon />
          </IconButton>
        </div>
      </Section>

      <Section title="Input, PasswordInput, Select">
        <div className={s.grid}>
          <Input placeholder="Название" />
          <Input icon={<SearchIcon />} placeholder="Поиск" />
          <PasswordInput placeholder="Пароль" defaultValue="kofe-i-pechenki" />
          <Select
            options={[
              { value: 'shared', label: 'Общее' },
              { value: 'personal', label: 'Личное' }
            ]}
          />
        </div>
      </Section>

      <Section title="Tabs">
        <Tabs
          label="Пример"
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'all', label: 'Все', count: 5 },
            { value: 'shared', label: 'Общее', count: 4 },
            { value: 'personal', label: 'Личное', count: 1 }
          ]}
        />
      </Section>

      <Section title="Text, Tag">
        <div className={s.row}>
          <Text>Обычный</Text>
          <Text tone="muted">Приглушённый</Text>
          <Text tone="accent">Акцент</Text>
          <Text tone="danger">Ошибка</Text>
          <Text mono>моноширинный</Text>
          <Tag>метка</Tag>
          <Tag tone="personal">личное</Tag>
          <Tag tone="accent">новое</Tag>
        </div>
      </Section>

      <Section title="Choice">
        <Choice icon={<InviteIcon />} title="Есть приглашение" note="Код от коллеги или с вашего компьютера" />
      </Section>

      <Section title="Banner, Progress">
        <Card className={s.flush}>
          <Banner title="Скачиваю версию 0.1.0: 5,2 из 17,2 МБ, 30 %">
            <Progress value={30} max={100} />
          </Banner>
          <Banner title="Есть новая версия 0.1.0 (у вас 0.0.4)" action={<Button variant="primary">Обновить</Button>}>
            <Text tone="muted" size="s">
              Скины как в Winamp.
            </Text>
          </Banner>
          <Banner tone="danger" title="Версия 0.1.0 не скачалась: нет сети" action={<Button>Повторить</Button>} />
        </Card>
      </Section>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={s.section}>
      <Heading level={3}>{title}</Heading>
      <Card>{children}</Card>
    </section>
  )
}
