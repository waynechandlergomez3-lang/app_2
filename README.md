This repository contains a nested Expo/Next mobile app in the `PMS_MobileApp` subfolder.

To work from the outer folder (this one) you can run the delegated npm scripts which forward to the inner project:

- Install dependencies: npm run install
- Start (inner project): npm run start
- Start with IP helper (inner project): npm run start:ip

These scripts simply run the corresponding commands in `PMS_MobileApp/` so you don't need to cd manually.
