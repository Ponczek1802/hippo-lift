# Bezpieczeństwo i prywatne dane

## Co może trafić do publicznego repozytorium

Kod aplikacji, statyczne ilustracje i ikony, publiczna biblioteka ćwiczeń z licencją, ogólna konfiguracja hostingu, reguły Firestore oraz testy z danymi przykładowymi.
Dwa pliki CSV w `dist/` są szablonem i krótkim przykładem importu, nie eksportem danych użytkownika.

## Czego nie publikować

- `dist/firebase-config.js`, `.firebaserc`, `.firebase/` i `.openai/`.
- Kluczy prywatnych, kont usług, poświadczeń Admin SDK, tokenów Firebase CLI/GitHub i plików `.env`.
- Historii treningów użytkowników, kopii localStorage, eksportów JSON/CSV i zrzutów Firestore lub Authentication.
- Zrzutów ekranu zawierających dane konta, lokalnych logów, kopii zapasowych i archiwów całego katalogu roboczego.

Samo `.gitignore` nie usuwa plików już śledzonych ani treści ze starszych commitów.
Uruchamiaj `npm run audit:public`, przeglądaj diff i korzystaj z `npm run audit:history` przed pierwszym pushem.
Nie kopiuj starej historii Git do nowej, oczyszczonej publikacji.

## Dostęp do bazy

Repozytorium uruchamia się domyślnie z `window.firebaseConfig = null` i nie łączy z produkcyjną bazą.
Firebase Web API key identyfikuje projekt; nie zastępuje uwierzytelnienia i reguł dostępu.
Ukrycie go w Git nie zabezpiecza samo w sobie działającej aplikacji, ponieważ przeglądarka musi otrzymać konfigurację Web.
Ochronę danych należy oprzeć na Firebase Authentication, właściwych Security Rules, ograniczeniach API i odpowiednio dobranych mechanizmach App Check/IAM.

Stan konta jest zapisywany w `users/{uid}`. Lokalne reguły wymagają zgodnego UID i nie przyznają dostępu innym kontom ani niezalogowanym użytkownikom.
Osoba wdrażająca własną kopię musi sprawdzić, czy te reguły faktycznie są opublikowane w jej projekcie.

## Zgłoszenie problemu

Nie wklejaj sekretów ani rzeczywistych danych treningowych do publicznych issues, PR-ów i logów CI.
Do odtworzenia błędu użyj minimalnych danych przykładowych. Przy problemie związanym z dostępem skontaktuj się prywatnie z właścicielem repozytorium lub użyj prywatnego zgłoszenia luki, jeśli właściciel je włączył.

Po przypadkowym opublikowaniu rzeczywistego sekretu najpierw go unieważnij lub wymień, a następnie usuń dane z historii i pozostałych kopii zgodnie z [instrukcją GitHub](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository).

Zakres lokalnego sprawdzania publikacji: nazwy plików, wzorce kluczy i tokenów, lokalne ścieżki, adresy e-mail spoza domen przykładowych oraz wybrane metadane. To pomoc przy przeglądzie, a nie dowód braku wszystkich możliwych danych wrażliwych.
