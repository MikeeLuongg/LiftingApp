# Running LiftLog on your iPhone (Mac)

The setup takes about 15 minutes. You need your Mac, your iPhone, and both on the same Wi-Fi network.

## 1. Install Node.js on your Mac
Node.js runs the app's development server.

1. Go to **https://nodejs.org** and download the **LTS** version for macOS (the `.pkg` installer).
   Expo SDK 58 needs Node 22.13 or newer. The current LTS (v26) is fine.
2. Open the downloaded file and click through the installer.
3. Open **Terminal** (press ⌘ Space, type `Terminal`, press Enter) and check that it worked:
   ```bash
   node -v
   ```
   You should see something like `v26.15.0`.

## 2. Get the code
**Option A: download a ZIP (no extra tools)**
1. Open **https://github.com/MikeeLuongg/LiftingApp**, click **Code → Download ZIP**, and unzip it.
2. In Terminal:
   ```bash
   cd ~/Downloads/LiftingApp-main
   ```

**Option B: git clone (easier to update later)**
```bash
cd ~
git clone https://github.com/MikeeLuongg/LiftingApp.git
cd LiftingApp
```
If macOS asks to install the "command line developer tools", click **Install**, then run the commands again.
To get later updates, run `git pull` in that folder.

## 3. Install and start
In Terminal, in the project folder:
```bash
npm install
npx expo start
```
The first `npm install` takes a minute or two. `npx expo start` shows a **QR code** in Terminal.
Keep that Terminal window open while you use the app this way.

## 4. Open it on your iPhone
1. Install **Expo Go** from the App Store. It must be version **58.x**, so update it if it's older.
2. Open the iPhone **Camera**, point it at the QR code in Terminal, and tap the banner that appears. LiftLog opens in Expo Go.
3. If iOS asks to let Expo Go find devices on your **local network**, tap **Allow**.
4. When you start your first workout, LiftLog asks to send notifications. Tap **Allow** so the rest timer can alert you while your phone is locked.

### If it won't connect
- Check that the Mac and iPhone are on the **same Wi-Fi network**. Guest or public networks often block this.
- Check **Settings → Privacy & Security → Local Network → Expo Go** is on.
- Or use tunnel mode, which works over the internet. On SDK 58 it needs a free Expo account:
  ```bash
  npx expo login
  npx expo start --tunnel
  ```

## 5. Things to check on the phone
These only work on a real iPhone, so they haven't been tested yet:
- [ ] The **rest timer vibrates** when it reaches zero with the app open.
- [ ] With the phone **locked**, you get a "Rest is over" notification at the right time.
- [ ] The **screen stays on** during a workout.
- [ ] The weight and reps fields and the RIR buttons are easy to tap, and the keyboard doesn't cover them.
- [ ] Close Expo Go mid-workout, reopen it: your logged sets are still there.
- [ ] The **exercise library** opens as a sheet, and search and the muscle filters work. Dumbbell weights take decimals (2.5 lb steps) if a location uses them.
- [ ] Pick a different **location** on Today: swaps show for exercises it can't do, and the weights fit its dumbbells.

## 6. Optional: use it without your Mac running
In the mode above, the app's code loads from your Mac, so the Mac must be on. To use the app anywhere, publish it to Expo's servers with **EAS Update** (free tier). Then Expo Go loads it from there.

```bash
npm install --global eas-cli
eas login                 # free Expo account
eas update:configure      # one-time: links the project to your account
eas update --branch main --message "First version"
```
Then sign in to **Expo Go** with the same Expo account. Since May 2026, Expo Go only opens published projects that belong to your account, and this one does. Find LiftLog under your projects, or open the update on **expo.dev** and scan its QR code.

I couldn't test the EAS Update steps from the cloud workspace, which can't reach Expo's servers. If a step differs, tell me what you see and I'll adjust.

**Important: back up before switching.** Expo Go may store data separately for the version from your Mac and the published version. Before you switch, open **History → Back up or restore your data → Share backup** in the old one. Save it to Notes, then paste it into **Restore** in the new one.

## Back up regularly
Your data lives only on your phone. Deleting Expo Go deletes it. Use **History → Back up or restore your data → Share backup** now and then, and save the text to Notes or Files.
