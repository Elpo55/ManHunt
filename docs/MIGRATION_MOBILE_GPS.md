# Passage du web au mobile

La version 0.1 utilisait un client web et des positions virtuelles. La version 0.2 a introduit Expo pour Android et iOS, MapLibre et le GPS du téléphone. Les règles partagées ont été conservées dans `packages/shared`. PostgreSQL est devenu la référence pour les positions, le consentement et les captures.

La migration [20261118000800](../supabase/migrations/20261118000800_real_world_gps.sql) a ajouté le flux GPS. Les migrations suivantes ont précisé les règles de visibilité et le nettoyage des événements de position. Utilisez les migrations du dossier [supabase/migrations](../supabase/migrations) dans leur ordre, selon le [guide de configuration](../SETUP_GUIDE.md).

Le fonctionnement actuel est décrit dans [Architecture](ARCHITECTURE.md) et [Sécurité](SECURITY.md). Les limites propres à Android et iOS sont couvertes par le [test terrain](../TESTING_GUIDE.md#essai-sur-téléphones).
