# Budgeter

An offline-first monthly budgeting app with a "liquid glass" UI, built for the Galaxy S24 Ultra (One UI / Android 16+) with Expo SDK 57.

## Features

- **A new budget every month**: each month tracks its own spending against its own limit, with a live progress ring, pacing against an even spend, and a daily allowance. You can step back through earlier months.
- **Rollover choice**: set from *Edit* on the dashboard:
  - **Fresh start**: every month resets to the limit.
  - **Carry over leftovers**: money you didn't spend last month is added to this month.
  - **Carry over leftovers and overspending**: leftovers are added, and if you went over last month, the extra is taken off this month.

  The limit and the rollover choice apply to later months as well, until you change them.
- **Categories**: built-in categories plus **your own custom categories** (name, emoji, colour, optional monthly cap). You can create them in *Categories* or inline while adding an expense. They're saved on the device and show up in every picker after that. Categories with history get archived rather than deleted.
- **Extra income**: log freelance work, bonuses, refunds and so on in the middle of a month, and send it to this month's budget, a savings pool, or a split of the two.
- **Payment detection** (Android): spots payments in bank SMS, UPI app and bank email notifications and offers to add them. It needs notification access, which you turn on in *Settings*, and the notifications are read on the phone.
- **Multi-currency**: 30 currencies with ISO-correct minor units. Every transaction keeps its own currency. Totals convert to a display currency you can switch at any time. Rates come from open.er-api.com, are cached offline, and refresh every 12 hours.
- **Liquid glass**: real backdrop blur on Android 12+ (`expo-blur` RenderNode), specular sheen, hairline borders, and a true-black AMOLED background. Light and dark follow the system, and there's a *Reduce transparency* setting for a high-contrast solid look.

## Structure

```
src/
  app/          Expo Router routes (thin wrappers)
  screens/      Dashboard, Categories, Settings
  components/
    glass/      LiquidBackground, GlassCard, GlassButton, GlassSheet
    budget/     HeroBudgetCard, CategoryProgressList, sheets, lists
    forms/      AmountField, CurrencyStrip, CategoryPicker, CategoryForm
  store/        Zustand store persisted to MMKV, selectors, defaults
  services/     Exchange-rate provider
  theme/        Theme tokens and useTheme
  types/        Domain models
  utils/        Money math, budget math, dates (with unit tests)
```

All money is stored as **integer minor units** together with a currency code, so no floating-point values are kept in state.

## Run it on your phone

MMKV, blur and the keyboard controller are native modules, so this app needs a **development build**. Expo Go won't work.

### Option A: cloud build (no Android Studio needed)

```bash
npm install
npx eas-cli@latest login
npx eas-cli@latest build --profile development --platform android
```

Install the APK from the link EAS gives you (allow "Install unknown apps" for your browser), then:

```bash
npm start   # scan the QR code with the dev build on the phone
```

For a standalone APK that doesn't need a dev server, use `--profile preview`.

### Option B: Android Studio (local)

One-time setup on the phone: go to **Settings → About phone → Software information** and tap **Build number** 7 times. Then go to **Settings → Developer options** and turn on **USB debugging**. Plug the phone in and accept the "Allow USB debugging" prompt.

Add these lines to `~/.zshrc`, then open a new terminal:

```bash
export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
export ANDROID_HOME="$HOME/Library/Android/sdk"
export PATH="$ANDROID_HOME/platform-tools:$PATH"
```

**Quickest way:** run `npm run android`. This builds the app, installs it on the connected phone, and starts Metro.

**Using the Android Studio UI:**
1. Run `npm start`. Leave this terminal open, because it serves the JavaScript.
2. In Android Studio, choose **File → Open** and select the `android/` folder. Wait for Gradle sync to finish.
3. Pick your Galaxy S24 Ultra in the device dropdown and press ▶ Run.

The `android/` folder is generated from `app.json`. Don't edit it by hand. After you add a native library or change `app.json`, rebuild it with `npx expo prebuild --platform android --clean`.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm start` | Start the Metro dev server for the dev client |
| `npm test` | Run unit tests for the money and budget math |
| `npm run typecheck` | Run the TypeScript checks |
| `npm run lint` | Run ESLint |
