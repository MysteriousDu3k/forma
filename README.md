# Forma – dziennik treningowy

Bieżnia, rowerek, ponad 200 ćwiczeń, rekordy i 1RM, trener Tosiek, plan tygodniowy, podsumowania, pomiary ciała. Działa w przeglądarce i offline, można ją zainstalować (PWA). Bez serwera i bez kompilacji.

## Publikacja na GitHub Pages
1. Załóż konto na github.com i utwórz nowe **publiczne** repozytorium, np. `forma`.
2. Na stronie repozytorium: **Add file → Upload files** (lub link „uploading an existing file”). Przeciągnij **wszystkie pliki z tego folderu** (nie sam folder ani ZIP) i kliknij **Commit changes**.
3. **Settings → Pages → Build and deployment**: Source = *Deploy from a branch*, Branch = `main`, folder `/ (root)`, **Save**.
4. Po chwili aplikacja będzie pod adresem `https://TWOJA-NAZWA.github.io/forma/`.

## Instalacja na urządzeniu
- **Android / komputer (Chrome, Edge):** otwórz adres → menu → „Zainstaluj aplikację” (albo zakładka Profil w aplikacji).
- **iPhone / iPad:** otwórz w Safari → Udostępnij → „Do ekranu początkowego”.

## Dane
- Każdy profil ma osobne dane zapisane w przeglądarce **na danym urządzeniu** (localStorage). Nic nie trafia na GitHub.
- Dane nie synchronizują się między urządzeniami. Przenosisz je przez Profil → „Pobierz kopię”, a na drugim urządzeniu wczytujesz na ekranie startowym.
- Wyczyszczenie danych przeglądarki usuwa dane – rób kopie.
- PIN to zasłona przed przypadkowym wejściem, nie szyfrowanie.

## Aktualizacje
Wgraj zmienione pliki do repozytorium. Jeśli zmienisz listę plików, zaktualizuj `FILES` i numer `CACHE` w `sw.js`.

Wyniki kcal, 1RM i składu ciała są szacunkami.
