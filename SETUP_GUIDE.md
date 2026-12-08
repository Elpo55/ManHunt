# Configurer ManHunt

## Supabase

Utilisez un projet de développement séparé pour les essais. L’application attend une URL HTTPS et la clé publique du projet (`publishable` ou `anon`). Le mot de passe PostgreSQL, la clé `service_role` et les identifiants SMTP restent côté serveur.

Depuis la racine du dépôt, authentifiez la CLI Supabase, liez le projet et examinez les migrations en attente.

```sh
npx supabase login
npx supabase link --project-ref VOTRE_REF
npx supabase db push --dry-run --remote
```

Appliquez les migrations avec `npx supabase db push --remote` après avoir vérifié le projet ciblé. Sur une base existante, consultez l’historique avant de modifier les migrations. Les fichiers de `supabase/migrations/` s’appliquent dans leur ordre chronologique. [Documentation Supabase CLI](https://supabase.com/docs/guides/local-development/local-and-hosted-projects)

### Authentification et e-mails

- Activez les connexions anonymes pour **Jouer en invité**.
- Activez le fournisseur e-mail et la confirmation d’adresse pour l’inscription par code. Utilisez `{{ .Token }}` dans les modèles de confirmation d’inscription, de changement d’adresse et de réinitialisation de mot de passe. L’application attend six chiffres.
- Configurez un fournisseur SMTP pour vos testeurs. Le service SMTP par défaut de Supabase limite les destinataires et le volume. Choisissez une durée de validité et des limites d’envoi adaptées au projet. [Modèles d’e-mails](https://supabase.com/docs/guides/auth/auth-email-templates) · [SMTP](https://supabase.com/docs/guides/auth/auth-smtp)

Par défaut, le fichier `supabase/config.toml` désactive la confirmation e-mail sur la pile locale. Les tests PGlite n’exercent pas l’envoi des codes.

### Realtime et nettoyage

Configurez le projet pour les canaux privés. Les migrations définissent les droits de lecture par salon et par audience de jeu. Le schéma `private` reste hors de l’API publique.

Activez `pg_cron`, puis appliquez [le script de maintenance](supabase/optional/pg_cron_jobs.sql) sur le projet cible. Vérifiez la présence de `pt-tick` et `pt-cleanup` dans `cron.job`. Le premier avance les parties sans client connecté. Le second purge notamment les traces arrivées à échéance. [Rétention](docs/SECURITY.md#rétention-et-retrait)

### Premier propriétaire

Sur une base vierge, connectez le compte qui doit administrer ManHunt. Vérifiez son UUID dans Auth. Affectez le rôle `owner` à son profil depuis l’éditeur SQL du projet si aucun propriétaire n’existe. Le déclencheur du schéma synchronise la colonne historique `is_admin`.

```sql
update public.profiles
set role = 'owner'
where id = 'UUID_DU_COMPTE'
  and not exists (select 1 from public.profiles where role = 'owner');
```

## Application et carte

Copiez [l’exemple d’environnement](apps/mobile/.env.example) vers `apps/mobile/.env`. Ce dernier est ignoré par Git.

```sh
cp apps/mobile/.env.example apps/mobile/.env
```

| Variable | Usage |
| --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL` | URL HTTPS du projet |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Clé publique Supabase |
| `APP_BUNDLE_ID` | Identifiant Android et iOS, à conserver pour les mises à jour d’une installation |
| `EXPO_PUBLIC_APP_NAME` | Nom affiché. Défaut Manhunt |
| `EXPO_PUBLIC_MAP_PROVIDER` | `openfreemap` par défaut, `maptiler` ou `custom` |
| `EXPO_PUBLIC_MAPTILER_KEY` | Clé cliente si MapTiler est choisi |
| `EXPO_PUBLIC_MAP_TILES_URL` | TileJSON pour un fournisseur personnalisé |
| `EXPO_PUBLIC_MAP_GLYPHS_URL`, `EXPO_PUBLIC_MAP_STYLE_URL`, `EXPO_PUBLIC_MAP_ATTRIBUTION` | Surcharges cartographiques facultatives |
| `EXPO_PUBLIC_GEOCODER_URL` | Point d’accès compatible Nominatim, facultatif |
| `EAS_PROJECT_ID`, `EAS_UPDATE_CHANNEL` | Projet et canal Expo pour les builds qui reçoivent des mises à jour à distance |

Les variables `EXPO_PUBLIC_*` sont lisibles dans le bundle. Renseignez les mêmes valeurs dans l’environnement EAS du profil choisi si vous compilez avec EAS. Redémarrez Metro après un changement du fichier `.env`. Pour un binaire autonome, inscrivez ces valeurs au moment du build.

## Premier essai

Ouvrez un [build de développement](DEPLOYMENT_GUIDE.md), connectez-vous en invité et créez un salon. Vérifiez que le fond de carte s’affiche et que le salon reçoit un code. Pour valider le GPS et les canaux privés, poursuivez avec le [test terrain à deux téléphones](TESTING_GUIDE.md#essai-sur-téléphones).
