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

## Phase 2, fondations pour de vraies données

Branche `demo-honest`, toujours sans mise à jour des tickets. Le code couvre les 36 items comme fondation locale. Ce n'est pas un pilote avec de vrais patients. Les comptes synthétiques sont sur l'écran de connexion. Mot de passe commun : `Lean-lab-demo`. Les pathologistes, la résidente et l'admin ont un second facteur. Le code s'affiche après le mot de passe, uniquement tant que `REAL_DATA` n'est pas à 1.

- FLOW-1 : les files du labo, du coordinateur et du bureau se rechargent toutes les 2 secondes.
- FLOW-2 : le labo a une saisie de scan (pistolet clavier) avec les étapes cut, stained, embedded et out of processor. Le dernier scan « ready » passe le cas en prêt sans clic, s'il n'a plus de commande ouverte.
- FLOW-3 : une demande IHC, moléculaire ou de coloration crée une commande. Le labo l'accuse réception. Les deux côtés voient le statut.
- FLOW-4 : le labo a un onglet histologie, IHC et moléculaire.
- FLOW-5 : le signal « Waiting: IHC Ki67, 2 days » puis « All results back » est calculé sur les commandes.
- FLOW-6 : la suggestion explique le choix (spécialité, absence, charge pondérée). Trois règles : présent, spécialité, charge. Le bureau montre la raison.
- FLOW-7 : complexité 1 à 4, défaut selon le prélèvement, modifiable au macro, utilisée comme poids.
- FLOW-8 : les cas du même patient (nom et date de naissance confirmés, pas de fusion silencieuse) sont listés par `view=history`.
- FLOW-9 : la résidente ne produit pas de compte rendu final. Le senior contresigne. Le PDF du senior porte son nom.
- FLOW-10 : « To secretary » envoie le texte à la file de frappe. La secrétaire le marque tapé.
- FLOW-11 : un lien à jeton, valable 7 jours, sans nom dans l'adresse. La liste dit envoyé et reçu.
- FLOW-12 : priorité routine, urgent, frozen. L'échéance passe au rouge dans les 20 heures, comme l'exemple 15:00 puis 11:00 le lendemain.
- FLOW-14 : médiane par étape à partir de l'audit. Les cas sans événement n'entrent pas dans la médiane.
- FLOW-15 : barres des cas reçus par jour sur le bureau, et charge pondérée par pathologiste.
- FLOW-16 : annulation avec motif, correction d'identité seulement si elle est confirmée, recoupe via une commande, frozen autorisé de l'accueil vers la lecture, second avis entrant ou sortant.
- FLOW-17 : alertes « urgent prêt », « résultats revenus », « échéance dans 4 heures ». Le texte porte le numéro de cas.
- TRACE-1 : étiquette cassette et lame en ZPL téléchargé, avec un QR. Pas de boîte d'impression. Aucune imprimante Zebra n'est branchée.
- TRACE-2 : un scan d'un autre cas bloque et reste dans l'audit.
- TRACE-4 : le bureau liste les cassettes déclarées et non incluses.
- TRACE-5 : heures de fixation, alerte sein hors 6–72 h avant un marqueur HER2, ER, PR ou Ki67.
- TRACE-6 : non-conformité avec motif, visible dans la liste qualité.
- SEC-1 : connexion, rôles, TOTP pour pathologiste, résident et admin. Un technicien qui ouvre `/diagnosis` est renvoyé au labo. L'identité n'est plus le nom choisi dans le navigateur.
- SEC-2 : `/api/local-db` refuse un appel sans session. Les fichiers déposés vont dans `data/private-uploads`. Un lien signé dure 5 minutes. Ce n'est pas encore les politiques Supabase.
- SEC-3 : les transitions refusées le sont dans la base fichier. Le numéro de cas vient d'un compteur verrouillé. Deux demandes de suite donnent deux numéros.
- SEC-4 : chaque changement de statut écrit un événement. Modifier ou supprimer cet événement échoue.
- SEC-5 : le nom et la date de naissance restent stockés, et une ligne patient est créée. Les files technicien et coordinateur ne reçoivent plus le nom.
- SEC-6 : un compte rendu signé ne peut plus être modifié. La correction est un avenant signé à part.
- SEC-7 : `REAL_DATA=1` interdit `cloud_demo`. Le mode local ne sort pas du serveur. Le mode EU n'accepte qu'un hôte en `.eu`. La démo synthétique peut encore appeler Gemini.
- SEC-8 : la dictée du navigateur, qui envoie l'audio à Google dans Chrome, n'est plus appelée. Il n'y a pas de Whisper local : le texte est saisi puis envoyé à la secrétaire.
- SEC-11 : brouillon dans `docs/SEC-11-data-protection-draft.md`. Pas relu par un juriste.
- SEC-12 : note de périmètre dans `docs/SEC-12-classification-note.md`. Pas un avis de classification.
- PROD-1 : photo prise au macro, vers le cas, hors dossier public. Le navigateur du téléphone peut encore proposer d'enregistrer l'image. À vérifier sur un iPhone.
- PROD-2 : deux blocs de texte (carotte mammaire, polype colique) et la possibilité d'en ajouter.
- MKT-2 : prix par acte. L'ancienne facture garde ses lignes. La suivante prend le nouveau prix. Le bandeau « Demo price list » reste.
- ENG-3 : journal local `data/error-log.ndjson`. Pas de projet Supabase de staging, pas de Sentry. Voir `docs/ENG-3-staging.md`.
- ENG-7 : plan de mesure dans `docs/ENG-7-pilot-measurement.md`. Pas signé par un labo.

## Encore à faire avant un vrai pilote

- Auth Supabase, TOTP sur téléphone, politiques RLS et buckets privés du cloud. La base fichier n'est pas ce verrou.
- Avis d'un juriste sur le brouillon SEC-11, et avis d'un consultant sur SEC-12.
- Imprimante d'étiquettes choisie avec un labo, et essai des étiquettes aux solvants.
- Service de dictée sur le serveur du labo.
- Projet de staging, surveillance d'erreurs, tests de bout en bout.
- Les colonnes `patient_name` et `dob` sont encore lues par les rôles autorisés. Elles ne sont pas supprimées.

Pour ouvrir l'app : se connecter. Le parcours filmé le 18 nov. à 01:11 a été fait avant cet écran. Un technicien ne peut plus enchaîner accueil, macro, lecture et facture avec le même compte. Le compte admin le peut. Le compte `lea.novak@lab.local` sert à montrer la double signature.

## Avant une nouvelle prise

1. Garder `NEXT_PUBLIC_DATA_STORE=local`. Ne pas viser l'ancienne base Supabase.
2. Ouvrir `/seed` si `data/local-db.json` est vide. Le compte admin seulement.
3. Se connecter. Pour rejouer le parcours complet, utiliser `admin.lab@lab.local`.
4. Ne pas montrer l'audit ni un vrai tarif. La connexion fait partie du parcours.
5. Déplacer le widget Xbox avant d'ouvrir un cockpit, pour laisser les boutons du haut visibles.
