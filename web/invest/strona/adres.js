// Dawne odnośniki do zakładek ekranu bota (np. usekaelia.xyz/#kompas) prowadzą teraz na /live
if (/^#(roj|autopilot|kompas|okx|rynek|narada|koszty|laboratorium|ewolucja|agenci|scalping|radar|dziennik|wiadomosci)$/.test(location.hash)) location.replace('/live' + location.search + location.hash);

// Dawne odnośniki workspace: rozmowy otwiera aplikacja, a opis ma teraz swoją stronę
if (new URLSearchParams(location.search).has('conversation')) location.replace('/app' + location.search);
if (location.hash === '#features') location.replace('/workspace#features');
