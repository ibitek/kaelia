// Dawne odnośniki do zakładek ekranu bota (np. usekaelia.xyz/#kompas) prowadzą teraz na /live
if (/^#(roj|autopilot|kompas|rynek|narada|koszty|laboratorium|ewolucja|agenci|scalping|radar|dziennik|wiadomosci)$/.test(location.hash)) location.replace('/live' + location.search + location.hash);

// Dawny link "Features" z workspace prowadzi do jego części na tej stronie.
if (location.hash === '#features') location.replace('#workspace');
