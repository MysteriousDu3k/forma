# Forma – dziennik treningowy

Bieżnia, rowerek, ciężary, plan tygodniowy, podsumowania, pomiary ciała. Działa w przeglądarce i offline, można ją zainstalować (PWA). Bez serwera i bez kompilacji.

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
