# WellFlow — Borewell Shop Android App

React Native Android client for the **WellFlow** Borewell Shop Management backend (`../server/`).

## Features

- **Authentication & First-Run Setup:** Owner sign-in (`POST /api/auth/login`), first-run shop/owner setup (`POST /api/auth/setup`), session verification (`GET /api/auth/me`), and encrypted JWT storage in Android Keystore via `react-native-keychain`.
- **Dashboard:** Live shop summary metrics (`GET /api/dashboard`), recent materials, and quick shortcuts.
- **Catalogue Masters:** Full CRUD and active/inactive filtering for **Materials** (dynamic specifications by type, HSN, GST rate, inclusive/exclusive GST pricing preview), **Categories**, and **Units**.
- **Quotations & Invoices:** Single-item and multi-item builder with searchable pickers, per-line inclusive/exclusive GST toggles, debounced server-calculated totals (`/preview`), history search, immutable invoice issuance, and native Android PDF **Open / Share / Save to Downloads**.
- **GST Reports:** Date-range output tax summary (`GET /api/gst/summary`), CGST/SGST/IGST splits, rate-wise breakdown, invoice register drill-down, and CSV export/sharing.
- **Shop Profile & Theme:** Shop identity, GSTIN/state configuration, bank & UPI details, PNG/JPEG logo preview and upload (`POST /api/shop/logo`), plus Light / Dark / System theme support and configurable server URL.

## Project Structure

```
mobile-app/
  package.json
  app.json
  index.js
  android/
  src/
    app/
      App.jsx
      navigation/
      providers/
    features/
      auth/
      dashboard/
      materials/
      categories/
      units/
      quotations/
      invoices/
      gst/
      shop-profile/
      more/
    shared/
      api/
      components/
      hooks/
      theme/
      utils/
    assets/
  artifacts/
    wellflow-android.apk
```

## API Base URL Configuration

Copy `.env.example` to `.env` if you want to bake in a custom default API URL at bundle time:

- **Physical Android device on Wi-Fi LAN (default):** `http://192.168.0.252:4000/api`
- **Android Emulator:** `http://10.0.2.2:4000/api`
- **Physical Android device via USB (`adb reverse tcp:4000 tcp:4000`):** `http://localhost:4000/api`
- **Hosted backend:** `https://your-domain.com/api`

You can also view, test (`/api/health`), and override the server URL directly inside the app from the **Sign-In** screen or **Workspace -> Backend server URL**.

## Running & Building

```powershell
# Run JS unit tests
npm test

# Start Metro bundler
npm start

# Build debug APK via Gradle wrapper
cd android
.\gradlew.bat assembleDebug
```
