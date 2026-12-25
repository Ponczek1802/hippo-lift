# Konfiguracja własnego Firebase

Bez Firebase aplikacja działa lokalnie i nie wymaga konta.

## Własny projekt

1. Utwórz projekt w [Firebase Console](https://console.firebase.google.com/).
2. Dodaj aplikację Web i skopiuj jej konfigurację klienta.
3. Uruchom `npm run setup`. W utworzonym `dist/firebase-config.js` zamień `null` na obiekt konfiguracji Web własnego projektu. Ten plik jest ignorowany przez Git i kontrola publikacji blokuje jego dodanie do repozytorium.
4. W Firebase Authentication włącz logowanie e-mailem i hasłem.
5. Utwórz Firestore w trybie produkcyjnym i opublikuj reguły z `firestore.rules`.
6. Dodaj używane domeny do autoryzowanych domen Authentication. Dla pracy lokalnej dodaj `localhost` i/lub `127.0.0.1`, jeśli używasz tych adresów.
7. Zainstaluj Firebase CLI według [oficjalnej instrukcji](https://firebase.google.com/docs/cli), a następnie wykonaj `firebase login` na swoim komputerze.
8. Skopiuj `.firebaserc.example` jako `.firebaserc` i zastąp przykładowy identyfikator identyfikatorem własnego projektu. Alternatywnie używaj jawnego `--project`.

Przykładowa forma lokalnej konfiguracji:

```js
window.firebaseConfig = {
  apiKey: 'YOUR_FIREBASE_WEB_API_KEY',
  authDomain: 'YOUR_FIREBASE_PROJECT_ID.firebaseapp.com',
  projectId: 'YOUR_FIREBASE_PROJECT_ID',
  appId: 'YOUR_FIREBASE_WEB_APP_ID'
};
```

To konfiguracja aplikacji Web, nie plik konta usługi. Nie umieszczaj tutaj klucza prywatnego, tokena Firebase CLI, hasła ani pliku Admin SDK.

## Wdrożenie

Najpierw sprawdź własny identyfikator projektu i reguły. Publikacja reguł zmienia kontrolę dostępu do danych w wybranym projekcie.

```sh
npm run check
firebase deploy --only hosting,firestore:rules --project YOUR_FIREBASE_PROJECT_ID
```

Kolejne zmiany samego interfejsu można publikować jako `firebase deploy --only hosting --project YOUR_FIREBASE_PROJECT_ID`.
Plik konfiguracji klienta pozostaje poza Git, ale trafia do hostingu jako część działającej aplikacji i jest widoczny dla przeglądarki.

## Ochrona danych

- Reguły w repozytorium wymagają zalogowania i zgodności UID z dokumentem `users/{userId}` przy odczycie, usunięciu, tworzeniu i aktualizacji. Pozostałe ścieżki nie mają przyznanego dostępu.
- Dodanie lub aktualizacja dokumentu może zawierać tylko pole `data` będące mapą. Reguły nie sprawdzają pełnej struktury każdego treningu.
- Publiczny kod nie zawiera danych z Firestore. Nie dodawaj do repozytorium eksportów danych ani eksportu użytkowników Authentication.
- Konto usługi i uprawnienia IAM wymagają osobnej ochrony; klient serwerowy Admin SDK nie korzysta z reguł w ten sam sposób co klient przeglądarkowy.
- Sprawdź ograniczenia klucza Web do właściwych API i rozważ App Check. Nie używaj tego samego publicznego klucza do płatnych API spoza wymaganych usług Firebase.

Przed użyciem własnego wdrożenia sprawdź oddzielnymi kontami, że użytkownik ma dostęp do własnych danych, a nie do danych drugiego konta. Nie testuj tego na cudzych danych.

Źródła: [klucze API Firebase](https://firebase.google.com/docs/projects/api-keys), [warunki reguł Firestore](https://firebase.google.com/docs/firestore/security/rules-conditions), [szybki start Hosting](https://firebase.google.com/docs/hosting/quickstart).
