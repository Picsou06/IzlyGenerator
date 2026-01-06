# Générateur de QR Code Izly

Un serveur web Node.js qui génère automatiquement des QR codes de paiement Izly.

## Description

Ce projet permet de générer des QR codes de paiement Izly en se connectant automatiquement au service mon-espace.izly.fr. Les QR codes sont générés à la demande et nettoyés automatiquement après 10 minutes.

**Cas d'usage** : Cette solution est particulièrement utile pour les téléphones anciens ou bas de gamme qui ne peuvent pas installer l'application Izly officielle. Le serveur utilise un backend léger qui charge facilement sur tous les appareils, même les plus modestes. Testé et fonctionnel sur Logicom Posh 405.

## Fonctionnalités

- Authentification automatique sur le service Izly
- Génération de QR codes de paiement
- Redimensionnement automatique des QR codes (90x90px)
- Nettoyage automatique des anciens QR codes (>10 minutes)
- Gestion de session avec reconnexion automatique si nécessaire
- Interface web simple
- Régénération automatique du QR code à chaque rechargement de la page

## Important

**Les QR codes Izly ne sont valides que pendant 5 minutes** après leur génération. Le QR code est automatiquement regénéré à chaque fois que vous rechargez la page, vous assurant d'avoir toujours un code valide.

## Prérequis

- Node.js (version 14 ou supérieure)
- npm ou yarn
- Un compte Izly actif

## Installation

1. Cloner le repository :
```bash
git clone https://github.com/Picsou06/IzlyGenerator.git
cd IzlyGenerator
```

2. Installer les dépendances :
```bash
npm install
```

## Utilisation

### Mode développement

```bash
npm start
```

Le serveur démarre sur `http://localhost:3516`

### Mode production avec PM2

```bash
pm2 start ecosystem.config.js
```

### Générer un QR code

Accédez à l'URL suivante dans votre navigateur :

```
http://localhost:3516/?username=VOTRE_NUMERO&password=VOTRE_CODE
```

Paramètres :
- `username` : Votre numéro de téléphone Izly (ex: 0612345678)
- `password` : Votre code à 6 chiffres

## Structure du projet

```
IzlyGenerator/
├── server.js              # Serveur Express principal
├── ecosystem.config.js    # Configuration PM2
├── package.json           # Dépendances du projet
├── public/
│   ├── index.html        # Page d'accueil
│   └── qrcodes/          # Stockage temporaire des QR codes
└── logs/                 # Logs PM2 (si PM2 est utilisé)
```

## Dépendances principales

- **express** : Framework web
- **cors** : Gestion des CORS
- **node-fetch** : Requêtes HTTP
- **sharp** : Traitement d'images
- **dotenv** : Gestion des variables d'environnement

## Configuration PM2

Le fichier `ecosystem.config.js` configure :
- Auto-redémarrage en cas de crash
- Limite de mémoire : 200MB
- Logs dans le dossier `./logs/`
- Délai de redémarrage : 4 secondes
- Maximum 10 redémarrages

## Sécurité

**ATTENTION** : Ce projet est à usage éducatif/personnel. Pour une utilisation en production :

- Ne jamais passer les identifiants en paramètres GET dans l'URL
- Implémenter une authentification côté serveur
- Utiliser HTTPS
- Stocker les identifiants de manière sécurisée
- Implémenter un système de rate limiting

## Nettoyage automatique

Les QR codes générés sont automatiquement supprimés :
- Au démarrage du serveur
- Toutes les minutes
- S'ils ont plus de 10 minutes

## Licence

MIT

## Avertissement

Ce projet interagit avec le service Izly. Assurez-vous de respecter les conditions d'utilisation du service Izly. L'auteur n'est pas responsable d'une utilisation inappropriée de ce code.
