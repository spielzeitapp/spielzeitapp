# Hallenspieltag · Prüfung für LIVE

Die Migration `20261211174959_hall_training_duel_round.sql` wurde mit Git-Blob `d497cbb68b458890a24ad18178c4374f04f68618` geprüft. Sie ersetzt ausschließlich die bestehende Triggerfunktion für interne Hallenspieltage. Sie verändert weder vorhandene Trainingsdaten noch Rollen oder Tabellenrechte.

Vor der Freigabe wurde auf LIVE lesend geprüft, dass die bestehende Validatorfunktion denselben Funktionskörper wie die Ausgangsmigration hat. Der Trigger läuft vor INSERT und UPDATE. RLS bleibt aktiv. Die drei bestehenden Policies verlangen die Mitarbeit im passenden Team und verweigern anonyme Auth-Sitzungen. Der Datenbankrolle `anon` fehlen Leserechte und Ausführungsrechte für die Speicherfunktion.

Die isolierte PostgreSQL-Probe mit synthetischen Trainingsdaten hat die Migration zweimal eingespielt. Mit der Datenbankrolle `authenticated` wurden das Speichern durch Trainer, doppelte Duellpaarungen, mehrere Spieler auf einem Duellplatz, veraltete Revisionen, der gesperrte Wechsel vor Rundenende, der Folgespielblock mit Trainer als Gast und der Schutz der gespeicherten Duelltabelle geprüft. Ein vorhandener Mannschaftsspielplan ließ sich weiterhin speichern. Eltern ohne Trainerberechtigung, anonyme Auth-Sitzungen und die Rolle `anon` wurden abgewiesen. Die Probe verwendet nachgebildete Mitgliedschaften und keine echten Spieler oder Termine.
