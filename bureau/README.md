# ADG Bureau (construit à côté, non branché sur l'application actuelle)

Test : https://answerdigitalofficiel-sudo.github.io/adg-ambassadeurs/bureau/

## Mise en route
1. Supabase > SQL Editor : coller et exécuter `bureau/sql/017_bureau.sql` (additif, rejouable). Lire les « NOTICE » à la fin : si un patch n'a pas pu être appliqué, me le dire.
2. Ouvrir `/bureau/` et se connecter avec le compte administrateur actuel : il devient automatiquement **CEO**.
3. Onglet **Organisation** : créer les 3 départements, « Enregistrer une personne » (infos même incomplètes) → lien à envoyer (WhatsApp ou copie).
4. La personne ouvre le lien, complète tous les champs obligatoires (nom, email, téléphone, adresse, CV, photo passeport, pièce d'identité), puis entre dans son espace avec les messages de bienvenue et de mission dans la messagerie.

## Ce que chaque rôle voit
- **Direction (CEO + assistant)** : crée départements et comptes, active/désactive les paiements, accède à tous les outils des départements.
- **Commercial & Marketing** : managers (équipe, ventes jour/7 j/total, points), demande de comptes (notification au manager), lecture + participation aux groupes des managers.
- **Administratif & Financier** : gains, dettes, archive des paiements de tous les ambassadeurs et managers ; « Marquer payé » seulement si la direction l'a activé.
- **Clientèle & Assistance** : abonnés des produits (nom, email, téléphone, début/fin, utilisation) et préoccupations des clients (répondre, recontacter, clore).

## Brancher un produit (cahier numérique, etc.)
Voir l'en-tête de `bureau/product-kit.js` : `registerSubscriber(...)`, `touch()` et le bouton « 💬 Aide » avec message d'espoir automatique.

## À la fusion (plus tard, après validation)
- Renommer « ADG Ambassadeurs » en « ADG Bureau » (titre, en-tête, manifest, README) et ajouter l'entrée Bureau dans l'application.
- Afficher les messages du Bureau (`bureau_group_posts`) dans les groupes de managers existants.
- Afficher aux managers les demandes de comptes et leur permettre d'y répondre.
- Rattacher le bouton d'aide et le suivi des abonnés à chaque produit.
