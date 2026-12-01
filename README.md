# Suivi de commandes

[Dépôt Git](https://github.com/BouhassouneMariam/Tp_WTR)

## Lancement

Depuis la racine du projet, lancer `docker compose up --build -d`.
Le serveur répond sur `http://localhost:3000`.
Au premier démarrage, JsonDB crée deux utilisateurs, trois produits et une liste de commandes vide. Le volume Docker `shop-data` conserve les données.

## API REST

Les requêtes avec un corps utilisent `Content-Type: application/json`.

| Méthode et route | Résultat |
| --- | --- |
| `GET /users` | `200` et la liste des utilisateurs |
| `GET /products` | `200` et la liste des produits avec leur stock disponible |
| `GET /orders` | `200` et la liste des commandes, y compris les commandes annulées |
| `GET /orders/:id` | `200` et la commande demandée |
| `POST /orders` | `201` et la commande créée en statut `preparing`. L’en-tête `Location` indique son URL. |
| `PATCH /orders/:id/status` | `200` et la commande mise à jour |

Exemple de corps pour `POST /orders`. Les trois valeurs doivent être des entiers positifs.

```json
{"userId":1,"productId":1,"quantity":2}
```

Exemple de corps pour `PATCH /orders/:id/status`.

```json
{"status":"shipped"}
```

Les transitions autorisées sont `preparing` → `shipped` ou `cancelled`, et `shipped` → `delivered`.
La création retire la quantité commandée du stock. L’annulation la remet en stock.
Si elle est toujours expédiée, la commande passe automatiquement à `delivered` 20 secondes après son expédition.

| Code | Motif |
| --- | --- |
| `400` | Corps JSON mal formé, champ obligatoire absent, identifiant, quantité ou statut invalide |
| `404` | Utilisateur, produit ou commande introuvable |
| `409` | Stock insuffisant ou transition de statut impossible |

## Flux SSE

| Route | Événements |
| --- | --- |
| `GET /events` | Toutes les créations, mises à jour et annulations de commandes, ainsi que les variations de stock |
| `GET /orders/:id/events` | État initial et mises à jour d’une commande en cours. Renvoie `204` si elle est déjà livrée ou annulée, `400` si l’identifiant est invalide et `404` si la commande n’existe pas. |

`order-created`, `order-status` et `order-cancelled` contiennent la commande au format JSON. Pour une commande en cours, le flux commence par un événement `order-status` avec son état actuel. L’événement `stock-changed` contient le produit avec son stock à jour et passe uniquement par le flux général.

Lorsqu’une commande est livrée ou annulée, le serveur envoie son statut final puis ferme le flux de cette commande. Le navigateur arrête les tentatives de reconnexion (bonus B2).
Les deux flux fixent le délai de reconnexion du navigateur à 5 secondes (bonus B3).
Les deux flux envoient un signal de maintien de connexion toutes les 15 secondes (bonus B4).

## Page de suivi

Créer une commande avec `POST /orders`, puis saisir son numéro sur `http://localhost:3000`.
Le lien `http://localhost:3000/?orderId=1` ouvre directement la commande 1.
La page utilise `GET /orders/:id` pour charger le statut initial et ouvre le flux de cette commande pour le mettre à jour sans rechargement.

## Bilan

### Exigences obligatoires

- [x] F1 — Deux utilisateurs et trois produits au démarrage. Utilisateurs, produits et commandes sont conservés dans JsonDB.
- [x] F2 — Validation des commandes et déduction de la quantité commandée du stock.
- [x] F3 — Progression de la commande de la préparation à la livraison, en passant par l’expédition.
- [x] F4 — Annulation possible avant expédition, avec restitution du stock et conservation de la commande annulée.
- [x] F5 — Livraison automatique 20 secondes après l’expédition.
- [x] F6 — Routes REST documentées et codes HTTP adaptés aux refus.
- [x] F7 — Événements SSE nommés pour les créations, les changements de statut, les annulations et les variations de stock.
- [x] F8 — Retrait des abonnés à la déconnexion.
- [x] F9 — Affichage et mise à jour du statut en direct, y compris lors de la livraison automatique.
- [x] F10 — Filtrage côté serveur des événements de la commande suivie.

### Bonus

- [ ] B1 — Rejeu des événements manqués après une coupure réseau.
- [x] B2 — Fermeture définitive du flux lors de la livraison ou de l’annulation.
- [x] B3 — Délai de reconnexion SSE fixé à 5 secondes.
- [x] B4 — Maintien du flux derrière un proxy qui coupe les connexions inactives après 30 secondes.
