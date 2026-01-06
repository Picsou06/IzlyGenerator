const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch');
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const app = express();
const PORT = 3516;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/public', express.static(path.join(__dirname, 'public')));

function buildCookieString(cookies) {
    return cookies.map(cookie => `${cookie.name}=${cookie.value}`).join('; ');
}

function cleanOldQRCodes() {
    const qrcodesDir = path.join(__dirname, 'public', 'qrcodes');
    if (!fs.existsSync(qrcodesDir)) {
        fs.mkdirSync(qrcodesDir, { recursive: true });
        return;
    }

    const files = fs.readdirSync(qrcodesDir);
    const now = Date.now();

    files.forEach(file => {
        const filepath = path.join(qrcodesDir, file);
        const stats = fs.statSync(filepath);
        const fileAge = now - stats.mtimeMs;

        // Supprimer les fichiers de plus de 10 minutes
        if (fileAge > 10 * 60 * 1000) {
            fs.unlinkSync(filepath);
            console.log('Ancien QR code supprimé:', file);
        }
    });
}

async function loginAndGetCookies(username, password) {
    try {
        // Étape 1: Récupérer le token et les cookies initiaux
        const initialResponse = await fetch('https://mon-espace.izly.fr/Home/Logon', {
            method: 'GET',
            headers: {
                'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                'accept-language': 'fr-FR,fr;q=0.9,en;q=0.8',
                'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            }
        });

        const html = await initialResponse.text();
        const tokenMatch = html.match(/name="__RequestVerificationToken".*?value="([^"]+)"/);

        if (!tokenMatch) {
            throw new Error('Token de vérification non trouvé');
        }

        const token = tokenMatch[1];

        // Récupérer les cookies initiaux
        const initialCookies = new Map();
        const initialSetCookie = initialResponse.headers.raw()['set-cookie'];
        if (initialSetCookie) {
            initialSetCookie.forEach(cookieString => {
                const parts = cookieString.split(';')[0].split('=');
                if (parts.length === 2) {
                    initialCookies.set(parts[0].trim(), parts[1].trim());
                }
            });
        }

        console.log('Token de vérification obtenu');
        console.log('Cookies initiaux:', Array.from(initialCookies.keys()));

        // Étape 2: Effectuer le login
        const cookieHeader = Array.from(initialCookies.entries())
            .map(([name, value]) => `${name}=${value}`)
            .join('; ');

        const loginResponse = await fetch('https://mon-espace.izly.fr/Home/Logon', {
            method: 'POST',
            headers: {
                'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                'accept-language': 'fr-FR,fr;q=0.9,en;q=0.8,nl;q=0.7,cs;q=0.6,tr;q=0.5,zh-CN;q=0.4,zh;q=0.3,it;q=0.2,ru;q=0.1,es;q=0.1',
                'cache-control': 'no-cache',
                'content-type': 'application/x-www-form-urlencoded',
                'pragma': 'no-cache',
                'cookie': cookieHeader,
                'referer': 'https://mon-espace.izly.fr/Home/Logon',
                'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            },
            body: `__RequestVerificationToken=${encodeURIComponent(token)}&ReturnUrl=&Username=${encodeURIComponent(username)}&Password=${encodeURIComponent(password)}`,
            redirect: 'manual'
        });

        console.log('Statut de login:', loginResponse.status);

        // Récupérer tous les cookies (initiaux + nouveaux)
        const allCookies = new Map(initialCookies);
        const loginSetCookie = loginResponse.headers.raw()['set-cookie'];

        if (loginSetCookie) {
            loginSetCookie.forEach(cookieString => {
                const parts = cookieString.split(';')[0].split('=');
                if (parts.length === 2) {
                    allCookies.set(parts[0].trim(), parts[1].trim());
                }
            });
        }

        const cookies = Array.from(allCookies.entries()).map(([name, value]) => ({
            name,
            value
        }));

        console.log('Cookies finaux:', cookies.map(c => c.name).join(', '));
        return cookies;
    } catch (error) {
        console.error('Erreur lors du login:', error);
        throw error;
    }
}

app.get('/', async (req, res) => {
    const { username, password } = req.query;

    if (!username || !password) {
        return res.send(`
            <!DOCTYPE html>
            <html lang="fr">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <title>QR Code Izly</title>
                <style>
                    body {
                        font-family: Arial, sans-serif;
                        max-width: 500px;
                        margin: 50px auto;
                        padding: 20px;
                        text-align: center;
                    }
                    .error {
                        color: red;
                        margin-top: 10px;
                    }
                </style>
            </head>
            <body>
                <h1>Identifiants manquants</h1>
                <p class="error">Veuillez fournir votre numéro de téléphone et votre code à 6 chiffres</p>
                <p>Exemple: /?username=0612345678&password=123456</p>
            </body>
            </html>
        `);
    }

    try {
        // Nettoyer les anciens QR codes
        cleanOldQRCodes();

        // Authentification avec les identifiants fournis dans la requête
        console.log('Authentification en cours pour', username);
        const credentialsCookies = await loginAndGetCookies(username, password);
        console.log('Authentification réussie pour', username);

        const cookieString = buildCookieString(credentialsCookies);

        const response = await fetch('https://mon-espace.izly.fr/Home/CreateQrCodeImg', {
            method: 'POST',
            headers: {
                'accept': '*/*',
                'accept-language': 'fr-FR,fr;q=0.9,en;q=0.8',
                'cache-control': 'no-cache',
                'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                'pragma': 'no-cache',
                'cookie': cookieString,
                'referer': 'https://mon-espace.izly.fr/Home/GenerateQRCode',
                'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            },
            body: 'numberOfQrCodes=1'
        });

        console.log('Status:', response.status);
        const text = await response.text();
        console.log('Réponse brute:', text.substring(0, 500));
        
        let data;
        try {
            data = JSON.parse(text);
        } catch (e) {
            console.log('Erreur de parsing JSON:', e.message);
            throw new Error('La réponse n\'est pas au format JSON');
        }
        
        console.log('Réponse API:', JSON.stringify(data, null, 2));
        
        if (data === 'SessionExpired' || (typeof data === 'string' && data.includes('SessionExpired'))) {
            console.log('Session expirée, reconnexion pour', username);
            const retryCookies = await loginAndGetCookies(username, password);
            console.log('Reconnexion réussie pour', username);

            // Réessayer de générer le QR code avec les nouveaux cookies
            const retryResponse = await fetch('https://mon-espace.izly.fr/Home/CreateQrCodeImg', {
                method: 'POST',
                headers: {
                    'accept': '*/*',
                    'accept-language': 'fr-FR,fr;q=0.9,en;q=0.8',
                    'cache-control': 'no-cache',
                    'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                    'pragma': 'no-cache',
                    'cookie': buildCookieString(retryCookies),
                    'referer': 'https://mon-espace.izly.fr/Home/GenerateQRCode',
                    'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
                },
                body: 'numberOfQrCodes=1'
            });

            const retryText = await retryResponse.text();
            data = JSON.parse(retryText);
        }

        if (data.images && data.images.length > 0) {
            // Décoder le base64 et redimensionner l'image
            const imageBuffer = Buffer.from(data.images[0], 'base64');
            const filename = `qrcode-${Date.now()}.png`;
            const filepath = path.join(__dirname, 'public', 'qrcodes', filename);

            // Redimensionner l'image à 10x10 pixels
            await sharp(imageBuffer)
                .resize(90, 90, {
                    fit: 'contain',
                    background: { r: 255, g: 255, b: 255, alpha: 1 }
                })
                .toFile(filepath);

            console.log('Image sauvegardée et redimensionnée:', filepath);

            // URL relative pour accéder à l'image
            const imageUrl = `/public/qrcodes/${filename}`;

            res.send(`<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
</head>
<body>
<center>
<img src="${imageUrl}" alt="QR">
<br><br><br><br><br><br><br><br><br><br>
<br><br><br><br><br><br><br><br><br><br>
</center>
</body>
</html>`);
        } else {
            throw new Error('Pas de QR code dans la réponse');
        }
    } catch (error) {
        console.error('Erreur lors de la génération du QR code:', error);
        res.send(`
            <!DOCTYPE html>
            <html lang="fr">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <title>Erreur</title>
                <style>
                    body {
                        font-family: Arial, sans-serif;
                        max-width: 500px;
                        margin: 50px auto;
                        padding: 20px;
                        text-align: center;
                    }
                    .error {
                        color: red;
                    }
                </style>
            </head>
            <body>
                <h2 class="error">Erreur lors de la génération du QR code</h2>
                <p>${error.message}</p>
            </body>
            </html>
        `);
    }
});

app.listen(PORT, async () => {
    console.log(`Serveur démarré sur http://localhost:${PORT}`);


    // Nettoyer les anciens QR codes au démarrage
    cleanOldQRCodes();

    // Nettoyer les anciens QR codes toutes les 5 minutes
    setInterval(() => {
        cleanOldQRCodes();
    }, 1 * 60 * 1000);
});