## ADDED Requirements

### Requirement: Application bootstrap

The application SHALL bootstrap a Vue 3 instance from `src/main.ts` that mounts the root `App` component to `#app` in `index.html`, with Vue Router and Pinia registered before mount so they are available to every component from first render.

#### Scenario: Dev server renders the root component

- **WHEN** a developer runs `npm run dev` and opens the served URL in a browser
- **THEN** the page returns HTTP 200, the document contains a `<div id="app">` populated by Vue, and the browser console shows no errors or warnings

#### Scenario: Router and store are available during component setup

- **WHEN** a component inside `App` calls `useRouter()` and `useAppStore()` (or any registered Pinia store) inside its `setup` function
- **THEN** both calls return defined instances and do not throw "no active pinia" or "router not provided" errors

### Requirement: Root layout shell

The root `App.vue` component SHALL render a `<RouterView />` so that the active route's component is the page body, and SHALL NOT contain page-specific markup of its own beyond minimal layout chrome.

#### Scenario: Routed page renders inside App

- **WHEN** the user navigates to `/`
- **THEN** the rendered DOM under `#app` contains the `HomeView` component's content

### Requirement: Placeholder home route

The router SHALL define a route at path `/` named `home` that renders a `HomeView` component. The home page SHALL display a recognizable application title (the literal text `PDF King`) and a short tagline describing the product purpose, so that the rendered shell can be visually and programmatically verified.

#### Scenario: Home route is reachable at root path

- **WHEN** a user visits `/`
- **THEN** the rendered page contains the text `PDF King` and a tagline mentioning PDF editing

#### Scenario: Unknown routes do not crash the app

- **WHEN** a user visits a path that has no registered route (e.g. `/does-not-exist`)
- **THEN** the application does not throw an unhandled error; it either renders the home page or a not-found message and the console shows no uncaught exceptions

### Requirement: Application title

The browser tab SHALL display `PDF King` as the document title for any route under the application.

#### Scenario: Home page sets document title

- **WHEN** the home page is rendered
- **THEN** `document.title` equals `PDF King`
