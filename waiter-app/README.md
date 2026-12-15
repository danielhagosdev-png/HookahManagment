# Waiter App

React Native (Expo) app for shisha lounge staff.

## Screens

| Screen | Description |
|--------|-------------|
| **Login** | Pick your name from the staff list, enter PIN |
| **Tables** (Home) | Zone tabs + live table grid. Tap a table to open/view its tab |
| **Orders** | All open tabs for today's shift |
| **Session** | View/add items to a tab, close the tab |
| **Me** (Profile) | Clock in/out, shift summary, sign out |

## Setup

1. Make sure the server (`shisha-lounge/server`) is running on port 4000.

2. Update the server IP in `src/api/client.js`:
   ```js
   export const SERVER_URL = 'http://192.168.1.100:4000';
   ```
   Replace `192.168.1.100` with your server machine's actual LAN IP.
   To find it: run `ipconfig` on Windows and look for IPv4 Address.

3. Install dependencies (already done if `node_modules` exists):
   ```bash
   cd waiter-app
   npm install
   ```

4. Start the app:
   ```bash
   npx expo start
   ```
   Then press **A** to open on Android emulator, **I** for iOS, or scan the QR code with the Expo Go app on your phone.

## Notes

- Staff must be **clocked in** to open tabs or add items (server enforces this).
- Clock in from the **Me** tab before starting a shift.
- Socket.io gives real-time table updates — table cards refresh automatically when another device changes a table status.
- The app works over the lounge's LAN (192.168.1.x). Server CORS is configured to allow all LAN devices.
