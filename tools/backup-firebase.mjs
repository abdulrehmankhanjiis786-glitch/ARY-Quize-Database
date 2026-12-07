// Full Firebase Realtime Database backup -> backup-YYYY-MM-DD-HHMM.json
// Works even when security rules are locked (uses the Admin SDK).
//
// Setup (one time):
//   1. Firebase Console > Project settings > Service accounts > "Generate new private key"
//      Save the file as service-account.json NEXT TO this script. NEVER commit/upload it.
//   2. npm i firebase-admin
// Run:
//   node backup-firebase.mjs
import admin from 'firebase-admin';
import { readFileSync, writeFileSync } from 'node:fs';

const DB_URL = 'https://ary-quiize-bank-data-default-rtdb.asia-southeast1.firebasedatabase.app';
const key = JSON.parse(readFileSync(new URL('./service-account.json', import.meta.url)));
admin.initializeApp({ credential: admin.credential.cert(key), databaseURL: DB_URL });

const snap = await admin.database().ref('/').once('value');
const data = snap.val() || {};
const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
const file = `backup-${stamp}.json`;
writeFileSync(file, JSON.stringify(data, null, 2));

console.log(`Saved ${file}`);
for (const k of Object.keys(data)) {
  const v = data[k];
  console.log(` ${k}: ${v && typeof v === 'object' ? Object.keys(v).length : 1} records`);
}
