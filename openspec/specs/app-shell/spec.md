# app-shell Specification

## Purpose
TBD - created by archiving change scaffold-vue3-framework. Update Purpose after archive.
## Requirements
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

The router SHALL define a route at path `/` named `home` that renders a `HomeView` component. The home page SHALL display the application title `PDF King`, a short tagline describing the product purpose, and an import surface (drop zone + file picker) that accepts one or more PDF files. Selecting valid PDF files SHALL load them into the document store and navigate to `/editor`.

#### Scenario: Home route is reachable at root path

- **WHEN** a user visits `/`
- **THEN** the rendered page contains the text `PDF King`, a tagline mentioning PDF editing, and a visible import surface with text inviting the user to drop or choose PDF files

#### Scenario: Unknown routes do not crash the app

- **WHEN** a user visits a path that has no registered route (e.g. `/does-not-exist`)
- **THEN** the application does not throw an unhandled error; it either renders the home page or a not-found message and the console shows no uncaught exceptions

#### Scenario: Selecting a valid PDF navigates to the editor

- **WHEN** a user drops a valid PDF file onto the import surface
- **THEN** the application loads the document, navigates to `/editor`, and the URL bar shows `/editor`

### Requirement: Application title

The browser tab SHALL display `PDF King` as the document title for any route under the application.

#### Scenario: Home page sets document title

- **WHEN** the home page is rendered
- **THEN** `document.title` equals `PDF King`

### Requirement: Editor route

The router SHALL define a route at path `/editor` named `editor` that renders an `EditorView` component. A navigation guard SHALL redirect users to `/` if they reach `/editor` without an imported document in the document store, and a non-blocking message SHALL be shown explaining why the redirect happened.

#### Scenario: Editor route renders when a document is loaded

- **WHEN** a user has imported a valid PDF and navigates to `/editor`
- **THEN** the `EditorView` component renders without errors

#### Scenario: Editor route redirects when no document is loaded

- **WHEN** a user navigates to `/editor` directly (e.g. via bookmark) with no document in the store
- **THEN** the router redirects to `/` and a user-visible message indicates that a PDF must be imported first

