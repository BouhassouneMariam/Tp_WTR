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
| `GET /orders/:id/events` | État initial et mises à jour de la commande demandée. Renvoie `400` si l’identifiant est invalide et `404` si la commande n’existe pas. |

`order-created`, `order-status` et `order-cancelled` contiennent la commande au format JSON. Le flux d’une commande commence par un événement `order-status` avec son état actuel. L’événement `stock-changed` contient le produit avec son stock à jour et passe uniquement par le flux général.

Les deux flux fixent le délai de reconnexion du navigateur à 5 secondes (bonus B3).
Les deux flux envoient un signal de maintien de connexion toutes les 15 secondes (bonus B4).

## Page de suivi

Créer une commande avec `POST /orders`, puis saisir son numéro sur `http://localhost:3000`.
Le lien `http://localhost:3000/?orderId=1` ouvre directement la commande 1.
La page utilise `GET /orders/:id` pour charger le statut initial et ouvre le flux de cette commande pour le mettre à jour sans rechargement.
