# Hippo Lift

Polski dziennik treningów siłowych, zaprojektowany przede wszystkim do używania na telefonie podczas treningu.

## Funkcje

- Plany treningowe, kolejność i alternatywy ćwiczeń oraz trening spontaniczny.
- Serie na powtórzenia i ciężar lub na czas, notatki oraz oceny.
- Cechy ćwiczeń: powtórzenia na stronę (wynik jednej strony, statystyki ×2) oraz kroki liczone osobno od objętości powtórzeń.
- Zachowanie rozpoczętego treningu po odświeżeniu i ponownym otwarciu aplikacji.
- Trwały zapis oczekującej synchronizacji, ponawianie połączenia i ochrona zakończonych treningów przed przywróceniem starszej aktywnej kopii z chmury.
- Powrót do ostatnio edytowanej serii i zwijanie poszczególnych ćwiczeń.
- Wyniki poprzedniego treningu jako podpowiedzi w pustych polach i stałe porównanie przy każdej serii. Rozwijana historia pokazuje do trzech ostatnich wykonań ćwiczenia wraz z notatkami.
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
Opcjonalnie, w środowisku testowym z dostępnym modułem Playwright i Chromium, można sprawdzić historię także w prawdziwej przeglądarce:

```sh
node tests/session-history-browser.cjs
```

Test uruchamia własny lokalny serwer bez Firebase i używa wyłącznie fikcyjnych danych. Sprawdza siedem rozmiarów ekranu (320–1440 px), oba motywy, wartości graniczne, notatki, stan pusty i brak przewijania poziomego. Zmienna `BROWSER_EXECUTABLE` pozwala wskazać lokalną instalację Chrome/Chromium, a `PR_MEDIA_DIR` opcjonalnie zapisać obrazy demonstracyjne. Nie jest to zależność uruchomieniowa aplikacji ani obowiązkowa część `npm run check`.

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

Cechy ustawisz przy dodawaniu lub edycji ćwiczenia. „Powtórzenia na stronę” dodają dopisek „(strona)” do wyświetlanej nazwy. Wpisany ciężar i liczba powtórzeń dotyczą jednej strony; objętość i łączna liczba powtórzeń uwzględniają obie strony. Ciężar maksymalny pozostaje ciężarem jednej strony. „Kroki” zmieniają jednostkę pola i są prezentowane na osobnych wykresach, bez doliczania do objętości powtórzeń. Serie na czas pozostają bez zmian. Cechy zapamiętujemy przy rozpoczęciu treningu i z wynikiem, więc późniejsza edycja biblioteki nie przelicza historii.

Przejrzane domyślne cechy zapisano w `vendor/free-exercise-db/exercise-trait-defaults.json`; `npm run catalog` odtwarza je w katalogu. Jednorazowa migracja `exerciseTraitDefaultsVersion` oznacza wybrane ćwiczenia jednostronne także w istniejących bibliotekach, po przywróceniu konta z serwera. Korzysta z identyfikatorów źródłowych i dokładnych, znormalizowanych nazw. Nie oznacza automatycznie wariantów wpisanych osobno jako lewa lub prawa strona ani ćwiczeń o niejednoznacznych nazwach. Zachowuje inne cechy, zapisane wyniki i znaczenie aktywnego treningu, również starszego bez migawki cech. Późniejsze ręczne wyłączenie cechy pozostaje zachowane.

## Import historii

W sekcji **Historia → Importuj treningi** pobierzesz szablon CSV, przypiszesz nazwy do swojej biblioteki i sprawdzisz wynik przed zapisem. Jeden wiersz odpowiada jednej serii. Jedna kombinacja daty i nazwy treningu tworzy sesję.

Rozszerzony szablon przyjmuje dodatkowo tryb ciężaru (`ciężar` lub `wspomaganie`), jednostkę (`powtórzenia` lub `kroki`), zapis na stronę (`tak` lub `nie`) i notatkę do ćwiczenia. Dla wspomagania podaj dodatnią wartość w kilogramach. W serii na stronę podaj wynik jednej strony. Wiersz na czas zawiera sekundy i może zawierać notatkę. Notatkę do ćwiczenia w danym treningu wystarczy wpisać w jednym wierszu. Starsze pliki siedmiokolumnowe oraz puste dodatkowe pola oznaczają zwykły ciężar i powtórzenia liczone łącznie.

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

Każde uzupełnienie pola zapisuje wynik i znacznik oczekującej synchronizacji jednym lokalnym zapisem, przed opóźnionym wysłaniem do chmury. Zakończenie treningu zapisuje historię i zamyka jego identyfikator przed usunięciem aktywnej sesji z interfejsu. Błąd lokalnego zapisu pozostawia trening otwarty i nie pokazuje sukcesu. Status odróżnia kopię na urządzeniu od zapisu potwierdzonego przez Firebase; przywracanie konta uzgadnia lokalną historię z kopią serwera. Konto bez kopii lokalnej czeka na przywrócenie danych przed edycją. Testy synchronizacji używają kontrolowanych, opóźnianych i odrzucanych odpowiedzi Firebase, bez dostępu do danych produkcyjnych.

## Pochodzenie ćwiczeń i licencja

Źródłem startowej biblioteki jest [Free Exercise DB](https://github.com/yuhonas/free-exercise-db).
Licencję tego zbioru zachowano w `vendor/free-exercise-db/LICENSE.md` oraz `dist/free-exercise-db-LICENSE.txt`.
Szczegóły adaptacji opisuje `dist/exercise-sources.html`.

Licencja własnego kodu projektu nie została jeszcze wybrana. Licencja zewnętrznego zbioru dotyczy tego zbioru, a nie automatycznie całej aplikacji.
