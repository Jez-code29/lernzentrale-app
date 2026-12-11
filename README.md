# Lernzentrale – Windows-App

Die Lernzentrale als eigene Windows-App mit Startmenü-Eintrag, Ladebildschirm und automatischen Updates.

## Herunterladen

**[Lernzentrale-Setup.exe herunterladen](https://github.com/Jez-code29/lernzentrale-app/releases/latest/download/Lernzentrale-Setup.exe)**

Beim ersten Start zeigt Windows eventuell „Der Computer wurde durch Windows geschützt“. Dann auf **Weitere Informationen** und **Trotzdem ausführen** klicken. Danach installiert sich die App von selbst.

## Updates

Die App sucht beim Start und jede Stunde nach einer neuen Version und installiert sie beim nächsten Neustart. In der App unter *Ich → App* gibt es außerdem „Nach Updates suchen“ und „Updaten“.

Neue Version veröffentlichen: in `package.json` die `version` erhöhen (z. B. 1.0.1). GitHub baut die App dann automatisch und veröffentlicht sie.
