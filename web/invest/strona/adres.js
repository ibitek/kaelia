// Dawne odnośniki do zakładek ekranu bota (np. usekaelia.xyz/#kompas) prowadzą teraz na /live
if (/^#(roj|autopilot|kompas|rynek|narada|koszty|laboratorium|ewolucja|agenci|scalping|radar|dziennik|wiadomosci)$/.test(location.hash)) location.replace('/live' + location.search + location.hash);
