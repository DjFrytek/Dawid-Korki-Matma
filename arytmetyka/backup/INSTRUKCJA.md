# Kopia zapasowa postępów w Arkuszu Google

Aplikacja zapisuje postęp w telefonie. Dodatkowo, po każdym treningu i każdej grze, może po cichu wysłać kopię do Twojego Arkusza Google. Dzięki temu:

- widzisz w arkuszu, kiedy i ile ćwiczył (poziom, XP, gwiazdki, zadania dziś, typowy czas),
- w aplikacji na swoim komputerze możesz otworzyć **Podgląd ucznia z chmury** (pełne statystyki i mapy opanowania),
- gdy coś stanie się z telefonem, jednym kliknięciem **przywracasz** postęp na nowym urządzeniu.

Konfiguracja zajmuje ok. 10 minut i robisz ją raz.

## 1. Utwórz arkusz i wklej skrypt

1. Wejdź na <https://sheets.new> (nowy Arkusz Google). Nazwij go np. „Arytmetyka – kopie”.
2. W menu wybierz **Rozszerzenia → Apps Script**.
3. Usuń przykładowy kod i wklej całą zawartość pliku [`Code.gs`](Code.gs).
4. W linii `const SECRET = 'ZMIEN-MNIE';` wpisz własne hasło, np. `const SECRET = 'kuzyn-liczy-2026';`.
5. Zapisz (ikona dyskietki).

## 2. Opublikuj skrypt jako aplikację internetową

1. Kliknij **Wdróż → Nowe wdrożenie**.
2. Przy „Wybierz typ” kliknij koło zębate i wybierz **Aplikacja internetowa**.
3. Ustaw:
   - **Wykonaj jako:** Ja (Twoje konto),
   - **Kto ma dostęp:** Każdy.
4. Kliknij **Wdróż**. Google poprosi o zgodę na dostęp do arkuszy. Zatwierdź (przy ostrzeżeniu „Aplikacja niezweryfikowana” kliknij „Zaawansowane” → „Przejdź do projektu”). To Twój własny skrypt.
5. Skopiuj **URL aplikacji internetowej** (kończy się na `/exec`).

„Każdy” oznacza, że adres przyjmuje zapytania bez logowania, ale bez poprawnego hasła (SECRET) skrypt niczego nie zapisze ani nie odda. Sam arkusz zostaje prywatny.

## 3. Wpisz adres w aplikacji (na telefonie ucznia i u siebie)

1. W aplikacji: **Profil → Dla nauczyciela** (za pierwszym razem ustawiasz PIN).
2. Wklej **Adres skryptu** i wpisz **Klucz** (to samo hasło co SECRET).
3. Kliknij **Wyślij kopię teraz**. W arkuszu pojawi się zakładka „Kopie” z pierwszym wierszem.

Od teraz kopia wysyła się sama po każdym treningu i każdej grze. Bez internetu wyśle się przy następnej okazji.

Na swoim komputerze wpisz ten sam adres i klucz, a potem używaj **Podgląd ucznia z chmury**. Pokazuje statystyki ucznia bez zmieniania niczego u Ciebie.

## Przywracanie

Na nowym telefonie: wpisz adres i klucz w panelu nauczyciela → **Przywróć z chmury**.

## Kilku uczniów

Każdy uczeń dostaje inną **Nazwę profilu** w panelu nauczyciela (np. `kuba`, `ola`). Wszyscy mogą korzystać z jednego arkusza.

## Zmiana kodu skryptu

Po zmianie kodu: **Wdróż → Zarządzaj wdrożeniami → ołówek → Wersja: Nowa wersja → Wdróż**. Adres zostaje ten sam.
