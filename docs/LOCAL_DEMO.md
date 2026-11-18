# Suivi local de la démo

Branche `demo-honest`, non poussée. Les statuts GitHub ne sont pas mis à jour depuis ici.

La base dans `.env.local` pointe encore vers l'ancien projet Supabase (`rqedvadgrkuxvpyrbeil`), pas vers la base de démo (`hcndoslyuavpsdirfulx`). Ne pas lancer le seed tant que ce n'est pas corrigé.

Base locale sans Docker : `NEXT_PUBLIC_DATA_STORE=local` dans `.env.local`. Les lectures et écritures passent par `/api/local-db` et sont enregistrées dans `data/local-db.json` (ignoré par git). Les formulaires déposés à l'accueil vont dans `public/local-uploads/`. Trois pathologistes synthétiques sont créés au premier accès : Dr. Ada Klein, Dr. Jonas Meyer, Dr. Sara Costa. Pour revenir à Supabase, retirer cette variable et redémarrer `npm run dev`. La pile `supabase start` reste possible plus tard, elle demande Docker.

## Déjà sur main

- DEMO-1 indicateurs du coordinateur calculés
- DEMO-2 facture calculée depuis le cas, tarif marqué démo
- DEMO-3 seed de 18 cas
- DEMO-5 langue de dictée configurable
- Cycle clinique et `billing_status` (partie de DEMO-4)

## Fait sur cette branche

- DEMO-6 : `/dashboard` redirige vers le poste demandé. `NewCaseModal`, `app-sidebar` et l'ancien client pathologiste sont supprimés. Le dock ne pointe plus vers l'ancien tableau. `assigned_to` n'est plus lu ni écrit dans `app/` et `components/`. La colonne reste en base.
- DEMO-7 : l'urgence vient de `is_urgent`. Le PDF porte le pathologiste choisi. L'étiquette cassette et l'étiquette de lame ouvrent une fenêtre, sans appeler `window.print()`. La boîte d'impression Windows ne bloque plus Chrome. Le bouton « Download / Print PDF » de la facture appelle encore `window.print()` : ne pas le cliquer pendant une prise. Les libellés « Completed today » ont été remplacés, faute d'horodatage de fin. Les alertes « ERRORE DETTAGLIATO » du cockpit sont en anglais.
- DEMO-8 : demander IHC ou moléculaire crée une lame en attente puis renvoie le cas au labo.
- DEMO-9 : images de lames dans `public/demo-slides/`. Les SVG sont en ASCII, sinon le navigateur refuse de les afficher. Dans le cockpit, la lame sélectionnée s'affiche dans le panneau de gauche. Une lame en attente dit qu'elle est encore au labo.
- DEMO-10 : trois PDF dans `public/demo-forms/` (sein tapé, côlon manuscrit, peau photographiée). Le seed les relie selon le type de prélèvement. Le bouton « Scan Request with AI » remplit le nom, la date de naissance, le médecin prescripteur (`origin`), les notes cliniques et le type de prélèvement. Le dépôt du fichier passe par la base locale.
- DEMO-11 : image et PDF passent par Gemini. Clé chiffrée dans `core/ai/gemini-secret.ts`, variable d'environnement prioritaire. Premier modèle utile : `gemini-flash-lite-latest`, puis repli. Les modèles 2.0, 1.5 et 2.5 répondent 404 sur cette clé.
- DEMO-12 : l'aperçu et le PDF partagent les mêmes sections (prélèvements, clinique, macroscopie, microscopie, IHC, moléculaire, conclusion, signataire, heure, pages, « Demonstration report »). « Preview report » est dans la feuille, pas seulement dans l'en-tête.
- DEMO-15 : `docs/DEMO_SCRIPT.md` suit un seul cas, du scan jusqu'à la facture. La prise de 01:11 le suit. Voir plus bas.
- DEMO-16 : l'accession ouvre sur aujourd'hui, avec « All cases ».
- DEMO-17 : cockpit pathologiste, feuille de rédaction comprise, sur le fond sombre des autres postes. Le coordinateur et la facturation passent en colonne sur écran étroit. La liste pathologiste prend toute la largeur. La mention « Demo price list » est au-dessus de la facture, et la page laisse la place du dock.

## Pas fait

- DEMO-4 : les pages ont encore chacune leur union de statuts. Le verrou des transitions en base est hors démo.
- DEMO-7 : pas de vrai compteur « terminé aujourd'hui » sans colonne d'horodatage.
- DEMO-13 et DEMO-14 : protection Vercel, plafond OpenAI, révocation de l'ancienne clé Google. Actions de compte, pas de code.
- DEMO-15 : la prise de 00:20 ne suit pas le script à un seul cas. Celle de 01:11 le suit.

## Enregistrement du 18 nov. 2026

Prise à garder : `C:\Users\KORT\Videos\Captures\LeanLab — Digital Pathology Workflow - Google Chrome 2026-11-18 01-11-47.mp4` (environ 12 min 50, ~1,0 Go). Xbox Game Bar, fenêtre Chrome sur `http://localhost:3000`, base fichier locale. Un seul cas, Giulia Marchetti `2026-0001`, du scan jusqu'à la facture. Aucune boîte d'impression Canon.

La prise de 01:00 a été supprimée. Elle s'arrêtait sur la boîte d'impression : `window.print()` bloquait Chrome tant que la boîte Canon restait ouverte. Les deux aides d'étiquette n'appellent plus `print()`.

Prise précédente, à ne plus utiliser pour la démo : `...\2026-11-18 00-20-34.mp4` (environ 8 min 10). Elle enchaîne trois cas déjà en base (Giulia DEMO-2026-0002, Elisabeth Braun, Felix Neumann) et annule la boîte Canon.

Prise ratée, à ignorer : `...\2026-11-18 00-18-40.mp4`. Elle montre l'accueil vide sur « Today » puis la barre de jeu par-dessus l'app.

Parcours de la prise de 01:11, dans l'ordre :

1. Accueil : scan de `public/demo-forms/breast.pdf`, enregistrement de Giulia Marchetti `2026-0001` (sein, Dr. Elena Conti). Fenêtre d'étiquette de bloc, fermée, sans boîte Canon.
2. Macro du même cas (pas le double urgent DEMO-2026-0002) : description, bloc A1, lame A1-HE, fenêtre d'étiquette cassette, Finish Case.
3. Labo : Print & Process sur A1-HE, toast « Label printed », Finish Lab Case.
4. Coordinateur : liste Dr. Ada Klein puis Assign. Auto-Distribute n'a pas été cliqué. Ada passe de 3 à 4 cas ouverts.
5. Cockpit : lame affichée, Preview report puis Cancel, Request IHC. Toast « IHC requested. The lab can see the new slide. »
6. Retour labo sur `/micro/2026-0001` : Print & Process sur A1-IHC, toast « Label printed », Finish Lab Case. Le cas quitte la file.
7. Cockpit : lame A1-IHC, texte « Invasive carcinoma of no special type. », aperçu avec CONCLUSION, pied « Demonstration report / Dr. Ada Klein / 18 Nov 2026, 01:23 », Confirm Signature. Toast « Case #2026-0001 signed successfully. Sent to Billing. »
8. Facturation : Giulia Marchetti `2026-0001`, bandeau puis mention sur la feuille « Demo price list. Not a real fee schedule. » Lignes : prélèvement A 150 €, H&E inclus 0 €, immunohistochimie 85 €, total 235 €. Le bouton Print PDF n'a pas été cliqué.

Constats de cette prise :

- Le filtre « Today » reste vide pour le seed. Le cas créé pendant la prise apparaît le jour même.
- La session était déjà Dr. Ada Klein. Pas de bascule de profil.
- Elisabeth Braun (DEMO-2026-0013) a été ouverte par erreur sur la file du labo, puis quittée sans rien modifier. Sa lame A1-IHC n'a pas été traitée.
- L'image de la lame A1-IHC porte la légende « Demonstration slide - PAS ». Le badge dit bien A1-IHC.
- Le correcteur du navigateur souligne une partie de la phrase de diagnostic.
- Le toast cassette dit encore « Cassette label sent to the printer » alors que rien n'est envoyé à l'imprimante.
- Le widget Xbox couvre Finish Lab Case. Le clic utile est l'extrémité droite du bouton, le mot « Case ».
- Le micro du widget a été activé par un clic manqué. L'enregistrement a continué.

Parcours de la prise de 00:20, pour mémoire :

1. Accueil de Giulia Marchetti (DEMO-2026-0002), PDF sein, texte clinique, ajout du bloc A1 et étiquette cassette. La boîte d'impression Canon a été annulée.
2. Bureau du coordinateur : files et charge (Ada 3, Jonas 1, Sara 1). Auto-Distribute n'a pas été cliqué.
3. Bascule du profil Roberta Castiglione vers Dr. Ada Klein, puis sa liste.
4. Cockpit d'Elisabeth Braun (DEMO-2026-0013) : clinique, macro, IHC, pastilles HE / TTF-1 / p40, enregistrement, demande IHC. Le toast confirme que le labo voit la nouvelle lame.
5. File du labo : Elisabeth Braun en « Additional Request », file active à 6.
6. Facturation : facture de Felix Neumann (DEMO-2026-0015), biopsie cutanée 150 €, H&E inclus, total 150 €.

Constats de la prise de 00:20 :

- Le filtre « Today » est vide : le seed date les cas de maintenant moins quelques jours, donc rien ne tombe sur la journée en cours. La liste utile est « All cases ».
- La session navigateur peut encore afficher Roberta Castiglione au premier écran. Il faut Switch Profile puis Ada Klein.
- Le toast « Cassette label sent to the printer » part à l'ouverture de la fenêtre, avant que l'impression soit confirmée.
- Le widget d'enregistrement Xbox couvre Enregistrer, Télécharger le PDF, Ouvrir la visionneuse et Signer. Ces trois derniers n'ont pas été montrés.
- Sur cette prise, la pastille A1-HE ne montrait pas l'image. Le cockpit affiche maintenant la lame sélectionnée dans le panneau de gauche.
- La mention « Demo price list. Not a real fee schedule. » était sous le dock sur cette prise. Elle est maintenant aussi au-dessus de la facture.

## Avant une nouvelle prise

1. Garder `NEXT_PUBLIC_DATA_STORE=local`. Ne pas viser l'ancienne base Supabase.
2. Ouvrir `/seed` si `data/local-db.json` est vide.
3. Suivre `docs/DEMO_SCRIPT.md` en choisissant « All cases ».
4. Ne pas montrer la connexion, l'audit, ni un vrai tarif.
5. Déplacer le widget Xbox avant d'ouvrir un cockpit, pour laisser les boutons du haut visibles.
