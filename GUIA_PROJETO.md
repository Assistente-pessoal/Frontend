# Guia do projeto Synapse

Este documento explica o frontend para quem já conhece React.js. A ideia principal é
esta:

> **React Native continua sendo React**: existem componentes, props, estado, hooks,
> contextos e composição. O que muda é o ambiente de renderização, a navegação e
> algumas APIs de dispositivo.

O Synapse é um aplicativo Expo/React Native que também pode ser executado no
navegador. Ele permite autenticar um usuário, escrever ou ditar um lembrete, enviar
somente o texto revisado para a Agenda API e agendar uma notificação local quando a
resposta contém uma data e um horário futuros.

## 1. Comparação rápida com React.js

| React.js tradicional | Este projeto |
|---|---|
| `div`, `p`, `button`, `input` | `View`, `Text`, `Pressable`, `TextInput` |
| CSS/SCSS | `StyleSheet.create` e estilos inline |
| React Router | Expo Router, baseado na árvore de arquivos |
| `localStorage` | armazenamento específico por plataforma |
| APIs do navegador | módulos Expo, com implementação `.web` quando necessário |
| `window.innerWidth` | `useWindowDimensions()` |
| `onClick` | `onPress` |
| `className` | prop `style` |
| `fetch` diretamente em componentes | serviços em `src/services` |
| Context API | Context API, usada em `src/context` |

O JSX e os hooks (`useState`, `useEffect`, `useMemo`, `useCallback`, `useRef`) têm
o mesmo modelo mental do React.js. A diferença mais importante é que um componente
visual não renderiza HTML: ele renderiza elementos nativos ou equivalentes para web.

## 2. Stack e ponto de entrada

- **Expo SDK 57** e **React Native 0.86.3**: runtime multiplataforma.
- **React 19.2.3**: modelo de componentes e hooks.
- **TypeScript 6**: tipos e validação estática.
- **Expo Router 57**: rotas a partir de arquivos em `src/app`.
- **Expo SecureStore**: token no Android/iOS.
- **Expo Notifications**: notificações locais nativas.
- **Expo Speech Recognition**: transcrição de voz.
- **Reanimated/Animated**: animações e transições.

O `main` em [package.json](./package.json) é `expo-router/entry`. Portanto, o
Expo Router inicia a aplicação e encontra [src/app/_layout.tsx](./src/app/_layout.tsx).
Não há um `index.js` global como em muitos projetos React web.

## 3. Arquitetura em camadas

```text
src/
├── app/          rotas: telas reconhecidas pelo Expo Router
├── components/   componentes visuais e shells de navegação
├── constants/    paleta, tema, fontes e espaçamentos
├── context/      estado global da sessão, preferências e lembretes
├── hooks/        hooks pequenos e reutilizáveis
├── services/     API HTTP, token, notificações e filas assíncronas
├── types/        declarações de tipos auxiliares
└── utils/        validação, persistência e primitivas assíncronas
```

Uma tela deve cuidar principalmente da composição visual e dos eventos de UI.
Regras de transporte HTTP ficam em `services`; estado compartilhado fica em
`context`; regras pequenas e independentes ficam em `utils`.

### Fluxo de inicialização

1. `expo-router/entry` carrega o layout raiz.
2. `AppSettingsProvider` lê as preferências salvas e resolve tema/animações.
3. `AuthSessionProvider` tenta restaurar o token e valida a conta com `GET /auth/me`.
4. Enquanto isso, `ProtectedApp` mostra um indicador.
5. Sem usuário, renderiza `AuthScreen`.
6. Com usuário, monta `ReminderSessionProvider` e `AppTabs`.
7. `AnimatedSplashOverlay` esconde a splash nativa depois que a primeira árvore é
   montada.

O `key={user.id}` em `_layout.tsx` é intencional: ao trocar de conta, desmonta o
estado temporário do compositor e cria uma sessão de lembretes limpa.

## 4. Rotas e navegação

O Expo Router usa a convenção de arquivos:

| Arquivo | Rota | Papel |
|---|---|---|
| `src/app/index.tsx` | `/` | Início e mensagem de apresentação |
| `src/app/reminders.tsx` | `/reminders` | Último lembrete salvo e status da API |
| `src/app/explore.tsx` | `/explore` | Guia de uso |
| `src/app/settings.tsx` | `/settings` | Preferências e logout |
| `src/app/_layout.tsx` | layout raiz | Providers, tema, autenticação e splash |

### Duas implementações de shell

- [src/components/app-tabs.tsx](./src/components/app-tabs.tsx) é o shell nativo.
  Usa `Stack`, `KeyboardAvoidingView`, medições da janela e uma navegação nativa
  própria. O compositor participa do layout e não fica por cima do teclado.
- [src/components/app-tabs.web.tsx](./src/components/app-tabs.web.tsx) é o shell
  web. Usa `Tabs`, `TabSlot`, `TabList` e `TabTrigger` do Expo Router UI, além do
  menu lateral web.
- [src/components/synapse-native-navigation.tsx](./src/components/synapse-native-navigation.tsx)
  usa `Modal` nativo para o drawer, gestos laterais e atalhos.
- [src/components/vox-navigation.tsx](./src/components/vox-navigation.tsx) é a
  alternativa web do menu, com overlay, drawer animado e `TabTrigger`.

Quando um import aponta para `app-tabs`, o bundler escolhe automaticamente
`app-tabs.web.tsx` no navegador. Esse padrão evita `Platform.OS` espalhado por
todo o código e permite usar APIs que realmente existem em cada plataforma.

## 5. Componentes importantes

### Compositor de lembretes

[src/components/reminder-composer.tsx](./src/components/reminder-composer.tsx) é
o principal fluxo de negócio da UI:

1. Mantém o texto no `ReminderSessionContext`.
2. Pode iniciar/parar reconhecimento em `pt-BR`.
3. Permite editar a transcrição antes do envio.
4. Valida texto vazio e limite de 2.000 caracteres.
5. Chama `createVoxReminder(text)`.
6. Exibe o resultado em Lembretes.
7. Tenta agendar uma notificação local.

O áudio não é enviado para o backend; somente o texto revisado é enviado. O uso de
`mounted`, `ownsRecognition`, `requestPending` e a comparação do token evita que
uma resposta atrasada de uma conta altere a UI de outra conta.

### Autenticação

[src/components/auth-screen.tsx](./src/components/auth-screen.tsx) alterna entre
login e cadastro, valida os campos, controla loading/erros e chama o contexto.
`Animated`, `KeyboardAvoidingView`, `SafeAreaView` e `ScrollView` tornam o fluxo
adequado para teclado e telas pequenas.

### Texto e tema

[src/components/app-text.tsx](./src/components/app-text.tsx) é o equivalente
local a um componente `Typography`: aplica escala de fonte, família escolhida,
contraste e correções de cor no tema escuro.

Os componentes [themed-text.tsx](./src/components/themed-text.tsx) e
[themed-view.tsx](./src/components/themed-view.tsx) são componentes de template do
Expo que continuam disponíveis para componentes auxiliares, como
[collapsible.tsx](./src/components/ui/collapsible.tsx),
[hint-row.tsx](./src/components/hint-row.tsx) e
[web-badge.tsx](./src/components/web-badge.tsx).

[src/components/animated-icon.tsx](./src/components/animated-icon.tsx) controla a
camada de splash com a marca Synapse. [external-link.tsx](./src/components/external-link.tsx)
abre links em navegador externo no web e em navegador embutido no nativo.

## 6. Contextos: estado compartilhado

### `AppSettingsProvider`

[src/context/app-settings.tsx](./src/context/app-settings.tsx) guarda:

- tema (`system`, `light`, `dark`);
- cor de destaque;
- família e escala da fonte;
- alto contraste;
- animações.

`normalizeSettings` funciona como uma fronteira de dados: valores antigos,
inválidos ou fora dos limites são convertidos para uma configuração segura. O hook
`useReducedMotion` também pode desativar animações mesmo que o usuário as tenha
habilitado.

### `AuthSessionProvider`

[src/context/auth-session.tsx](./src/context/auth-session.tsx) é o equivalente a
um `AuthProvider` de uma aplicação React web. Ele expõe:

```ts
user
initializing
startupMessage
signIn(email, password)
signUp(name, email, password)
signOut()
```

Além de autenticar, ele coordena a invalidação do token, a limpeza das notificações
e as transições de conta. A sessão é considerada válida apenas depois de
`/auth/me`.

### `ReminderSessionProvider`

[src/context/reminder-session.tsx](./src/context/reminder-session.tsx) guarda o
rascunho, o último resultado salvo e o status de conexão da API. O provider é
montado somente para um usuário autenticado. A sequência e o `AbortController`
impedem que um health check antigo sobrescreva o resultado de uma requisição real.

## 7. Serviços e comunicação com o backend

### URL e transporte

- [src/services/api-config.ts](./src/services/api-config.ts) define a URL final
  e timeout de 75 segundos.
- [src/utils/api-url.ts](./src/utils/api-url.ts) valida
  `EXPO_PUBLIC_API_URL`, remove barras finais e bloqueia configurações inseguras.
- [src/services/http-client.ts](./src/services/http-client.ts) centraliza
  `fetch`, timeout, cancelamento e parsing JSON. O timeout cobre tanto headers
  quanto o corpo da resposta.
- [src/utils/api-errors.ts](./src/utils/api-errors.ts) filtra HTML, mensagens
  genéricas e payloads inválidos antes de exibir erro para o usuário.

### Autenticação

[src/services/auth-api.ts](./src/services/auth-api.ts) implementa:

| Método | Endpoint |
|---|---|
| cadastro | `POST /users` |
| login | `POST /auth/login` |
| sessão atual | `GET /auth/me` |
| logout | `POST /auth/logout` |

[src/services/token-store.ts](./src/services/token-store.ts) é uma fábrica
independente de armazenamento que serializa operações e invalida operações antigas.
As implementações por plataforma são:

- [auth-token.ts](./src/services/auth-token.ts): `expo-secure-store` no Android/iOS;
- [auth-token.web.ts](./src/services/auth-token.web.ts): somente memória no
  navegador; recarregar a página exige login novamente.

### Lembretes

[src/services/vox-api.ts](./src/services/vox-api.ts) implementa:

- `GET /api/vox/health`;
- `POST /api/vox/transcriptions`;
- cabeçalho `Authorization: Bearer <token>`;
- validação da resposta e expiração local em HTTP 401.

O frontend não envia `ownerId`: o backend identifica o proprietário pelo token.

### Notificações

- [src/services/vox-notifications.ts](./src/services/vox-notifications.ts) cria
  canal Android, pede permissão e agenda a data futura.
- [vox-notifications.web.ts](./src/services/vox-notifications.web.ts) informa que
  notificações locais não são suportadas no navegador.
- [src/services/notification-queue.ts](./src/services/notification-queue.ts)
  serializa agendamento e logout. Se o logout acontecer enquanto o sistema nativo
  retorna um ID, o alerta antigo é cancelado.

Essa diferença `.web.ts` é semelhante a um adapter ou implementação por ambiente:
o componente chama a mesma função, mas cada plataforma fornece o comportamento
adequado.

## 8. Tema, hooks e utilitários

- [src/constants/app-palette.ts](./src/constants/app-palette.ts): paletas claro,
  escuro OLED, contraste e cinco cores de destaque.
- [src/constants/theme.ts](./src/constants/theme.ts): cores/fontes/espaçamentos
  legados usados pelos componentes base do template.
- [src/hooks/use-color-scheme.ts](./src/hooks/use-color-scheme.ts): delega ao
  React Native.
- [src/hooks/use-color-scheme.web.ts](./src/hooks/use-color-scheme.web.ts):
  evita divergência entre SSR e hidratação no web.
- [src/hooks/use-reduced-motion.ts](./src/hooks/use-reduced-motion.ts): consulta
  preferência de acessibilidade nativa.
- [src/hooks/use-reduced-motion.web.ts](./src/hooks/use-reduced-motion.web.ts):
  usa `prefers-reduced-motion`.
- [src/hooks/use-theme.ts](./src/hooks/use-theme.ts): expõe o tema legado.
- [src/utils/settings-storage.ts](./src/utils/settings-storage.ts): salva
  preferências em arquivo no nativo e `localStorage` no web.
- [src/utils/async-queue.ts](./src/utils/async-queue.ts): executa mutações em
  ordem mesmo quando uma operação anterior falha.

## 9. Configuração e arquivos de projeto

- [app.json](./app.json): nome, ícones, scheme, permissões, plugins nativos,
  splash, notificações, voz e experimentos do Expo Router.
- [eas.json](./eas.json): perfis EAS `preview` (APK interno) e `production`, com
  URL pública da API.
- [package.json](./package.json): scripts, dependências e ponto de entrada.
- [package-lock.json](./package-lock.json): versões exatas instaladas pelo npm.
- [tsconfig.json](./tsconfig.json): modo strict, alias `@/*` e inclusão dos tipos.
- [eslint.config.js](./eslint.config.js): configuração flat baseada em
  `eslint-config-expo`.
- [.env.example](./.env.example): exemplos de URL local; não contém segredo.
- [src/types/expo.d.ts](./src/types/expo.d.ts): declaração inicial dos tipos Expo.
- [scripts/reset-project.js](./scripts/reset-project.js): script original do
  template para resetar a estrutura; não participa do runtime normal.
- [AGENTS.md](./AGENTS.md): convenções operacionais para manutenção do projeto.

Os diretórios `ios/` e `android/` não fazem parte do código-fonte atual. O Expo os
gera quando necessário; comportamento nativo deve ser configurado em `app.json`
ou por plugins, não editando arquivos gerados manualmente.

## 10. Testes e automação

Os testes ficam em `tests/` e exercitam regras que não dependem de renderizar uma
tela:

- [api-config.test.ts](./tests/api-config.test.ts): URL e mensagens seguras;
- [async-queue.test.ts](./tests/async-queue.test.ts): ordem e recuperação da fila;
- [http-client.test.ts](./tests/http-client.test.ts): timeout, cancelamento e
  parsing;
- [notification-queue.test.ts](./tests/notification-queue.test.ts): logout
  durante agendamento;
- [token-store.test.ts](./tests/token-store.test.ts): concorrência de login,
  restore, logout e expiração.

Comandos principais:

```bash
npm run typecheck  # TypeScript da aplicação e dos testes
npm run lint       # ESLint/Expo
npm test           # testes Node
npm run check      # os três anteriores
npx expo export --platform web
```

[.github/workflows/validate.yml](./.github/workflows/validate.yml) executa
`npm ci`, `npm run check` e exportação web em pushes/PRs. O workflow
[build-android.yml](./.github/workflows/build-android.yml) valida, executa
`expo-doctor`, compila o APK pelo EAS e publica o artifact por 14 dias.

## 11. Fluxo completo de criar um lembrete

```text
usuário digita/fala
        ↓
ReminderComposer
        ↓
ReminderSessionContext (rascunho)
        ↓
createVoxReminder(text)
        ↓
HTTP POST /api/vox/transcriptions + Bearer token
        ↓
Agenda API → interpretador → persistência MongoDB
        ↓
VoxInterpretation
        ├── ReminderSessionContext.lastSaved
        └── scheduleLocalReminder (somente nativo)
```

O ponto de atenção para quem vem do React.js é que o compositor permanece montado
no shell enquanto o usuário alterna entre `/` e `/reminders`. Por isso o texto,
mensagens e gravação não são perdidos na navegação.

## 12. Como navegar no código

Para alterar a tela:

1. Comece pelo arquivo em `src/app`.
2. Identifique os componentes usados pela tela.
3. Leia o contexto que fornece o estado.
4. Siga os serviços chamados pelos handlers.
5. Se o comportamento for específico de plataforma, procure o par `.web.ts` ou
   `.web.tsx`.
6. Rode `npm run check`.

Para adicionar uma funcionalidade de backend, não faça `fetch` diretamente no JSX:
adicione ou reutilize um serviço, tipifique a resposta, trate HTTP/timeout e
integre o resultado ao contexto ou componente apropriado.

