# Hippo Lift

Polski dziennik treningów siłowych, zaprojektowany przede wszystkim do używania na telefonie podczas treningu.

## Funkcje

- Plany treningowe, kolejność i alternatywy ćwiczeń oraz trening spontaniczny.
- Serie na powtórzenia i ciężar lub na czas, notatki oraz oceny.
- Zachowanie rozpoczętego treningu po odświeżeniu i ponownym otwarciu aplikacji.
- Powrót do ostatnio edytowanej serii i zwijanie poszczególnych ćwiczeń.
- Wyniki poprzedniego treningu jako podpowiedzi w pustych polach.
- Historia, porównania serii, wykresy postępów, import CSV i eksport JSON.
- Motyw jasny i ciemny oraz instalacja PWA.
- Opcjonalne konta Firebase Authentication i synchronizacja Firestore.

## Uruchomienie lokalne

Wymagany jest Node.js 22 lub nowszy z npm. Projekt nie wymaga instalowania zależności npm ani kompilacji.

```sh
npm start
```

Otwórz adres wypisany w terminalu, domyślnie `http://127.0.0.1:5173`.
Pierwsze uruchomienie tworzy lokalny, ignorowany przez Git plik `dist/firebase-config.js` na podstawie przykładu.
Domyślnie `window.firebaseConfig = null`, więc aplikacja zapisuje dane wyłącznie w przeglądarce i nie łączy się z bazą Firebase.
Kolejne uruchomienia zachowują istniejącą konfigurację.

Nie otwieraj pliku HTML przez `file://`; aplikacja korzysta z modułów JavaScript.

## Sprawdzanie projektu

```sh
npm run check
```

Polecenie sprawdza pliki przeznaczone do publikacji i uruchamia testy zachowania treningu, serii, importu CSV, formularza konta oraz zabezpieczeń publikacji.
Testy używają danych przykładowych i nie łączą się z bazą użytkowników.

## Struktura

| Ścieżka | Zawartość |
| --- | --- |
| `dist/` | Kod strony i statyczne zasoby; to źródła aplikacji, mimo nazwy katalogu. |
| `dist/app.js` | Widoki, trening, zapis lokalny i synchronizacja konta. |
| `dist/firebase-config.example.js` | Neutralny przykład konfiguracji bez połączenia z bazą. |
| `firestore.rules` | Reguły dostępu do danych przypisanych do kont. |
| `firebase.json` | Ogólna konfiguracja hostingu i ścieżka reguł. |
| `vendor/free-exercise-db/` | Publiczny zbiór ćwiczeń, wybór rekordów i jego licencja. |
| `tests/` | Testy z przykładowymi danymi. |
| `scripts/` | Przygotowanie konfiguracji lokalnej i kontrola publikowanych plików. |

Bibliotekę ćwiczeń można ponownie wygenerować poleceniem `npm run catalog`.

## Firebase i publikacja aplikacji

Zobacz [FIREBASE.md](FIREBASE.md). Każda kopia projektu powinna używać własnego projektu Firebase.
Repozytorium nie zawiera konfiguracji produkcyjnej, kont użytkowników ani eksportów ich treningów.
Publikacja kodu na GitHubie nie uruchamia wdrożenia strony.

PWA wymaga internetu przy uruchomieniu. Service worker przechowuje tylko stronę informującą o braku połączenia; nie buforuje danych konta ani aplikacji do pełnej pracy offline.

## Przygotowanie publicznego repozytorium

Przed pierwszym commitem:

```sh
git init -b main
npm run hooks:install
npm run check
git add .
node scripts/check-public.cjs --staged
```

Następnie utwórz commit i połącz katalog z własnym, pustym repozytorium GitHub.
Nie kopiuj tutaj starego katalogu `.git`, danych przeglądarki ani prywatnych eksportów.

Po utworzeniu historii Git można dodatkowo uruchomić:

```sh
npm run audit:history
```

Hook przed commitem blokuje wykryte klucze, tokeny, prywatne konfiguracje i eksporty w dodawanych plikach. Jego instalację wykonuje się osobno w każdej kopii repozytorium.
Kontrola wzorców pomaga wychwycić pomyłki, ale nie zastępuje przeglądu zmian.

## Dane i bezpieczeństwo

Zobacz [SECURITY.md](SECURITY.md). W trybie lokalnym usunięcie danych przeglądarki usuwa zapisane treningi; korzystaj z eksportu JSON do własnych kopii zapasowych i przechowuj je poza repozytorium.

Synchronizacja zapisuje stan konta w jednym dokumencie Firestore. Jednoczesna edycja na kilku urządzeniach może nadpisać zmiany. Projekt nie ma jeszcze automatycznego rozwiązywania konfliktów, resetowania hasła ani przywracania eksportu JSON.

## Pochodzenie ćwiczeń i licencja

Źródłem startowej biblioteki jest [Free Exercise DB](https://github.com/yuhonas/free-exercise-db).
Licencję tego zbioru zachowano w `vendor/free-exercise-db/LICENSE.md` oraz `dist/free-exercise-db-LICENSE.txt`.
Szczegóły adaptacji opisuje `dist/exercise-sources.html`.

Licencja własnego kodu projektu nie została jeszcze wybrana. Licencja zewnętrznego zbioru dotyczy tego zbioru, a nie automatycznie całej aplikacji.
