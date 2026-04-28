#!/bin/bash
set -e

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}"
echo "  ======================================================"
echo "   ResidenceApp"
echo "   Installation automatique VPS — Docker + Traefik"
echo "  ======================================================"
echo -e "${NC}"

if [ "$EUID" -ne 0 ]; then
    echo -e "${RED}Ce script doit être exécuté en tant que root (sudo bash setup_vps.sh)${NC}"
    exit 1
fi

echo -e "${YELLOW}Configuration requise :${NC}"
echo ""
read -p "  Domaine de l'application (ex: residence.gsoft-bf.com) : " DOMAIN
read -p "  Repo GitHub (ex: https://github.com/6cBrak/ResidenceApp.git) : " GITHUB_URL
echo ""
read -s -p "  Mot de passe MySQL (choisissez-en un fort) : " DB_PASSWORD
echo ""

SECRET_KEY=$(openssl rand -base64 64 | tr -d "=+/\n" | cut -c1-50)

echo ""
echo -e "${YELLOW}Récapitulatif :${NC}"
echo "  Domaine    : $DOMAIN"
echo "  GitHub     : $GITHUB_URL"
echo "  Secret Key : ${SECRET_KEY:0:12}... (auto-générée)"
echo ""
read -p "Confirmer et lancer l'installation ? (o/n) : " CONFIRM
if [[ "$CONFIRM" != "o" && "$CONFIRM" != "O" ]]; then
    echo "Installation annulée."
    exit 0
fi

# ── Docker (si pas déjà installé) ────────────────────────────────────────────
echo ""
echo -e "${BLUE}[1/5] Vérification Docker...${NC}"
if command -v docker &>/dev/null; then
    echo -e "${GREEN}  OK : Docker déjà installé${NC}"
else
    apt-get update -qq
    apt-get install -y -qq ca-certificates curl gnupg lsb-release
    install -m 0755 -d /etc/apt/keyrings
    curl -fsSL https://download.docker.com/linux/ubuntu/gpg \
        | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
    chmod a+r /etc/apt/keyrings/docker.gpg
    echo \
      "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] \
      https://download.docker.com/linux/ubuntu \
      $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
      | tee /etc/apt/sources.list.d/docker.list > /dev/null
    apt-get update -qq
    apt-get install -y -qq docker-ce docker-ce-cli containerd.io docker-compose-plugin
    systemctl enable docker && systemctl start docker
    echo -e "${GREEN}  OK : Docker installé${NC}"
fi

# ── Réseau web partagé ────────────────────────────────────────────────────────
echo ""
echo -e "${BLUE}[2/5] Réseau Docker partagé (web)...${NC}"
docker network create web 2>/dev/null \
    && echo -e "${GREEN}  OK : Réseau 'web' créé${NC}" \
    || echo -e "${GREEN}  OK : Réseau 'web' déjà existant${NC}"

# ── Traefik (si pas déjà lancé) ───────────────────────────────────────────────
echo ""
echo -e "${BLUE}[3/5] Vérification Traefik...${NC}"
if docker ps --format '{{.Names}}' | grep -q traefik; then
    echo -e "${GREEN}  OK : Traefik déjà en cours d'exécution${NC}"
else
    echo -e "${YELLOW}  Traefik non détecté — lancez d'abord le script setup_vps.sh de CashFlow Manager${NC}"
    echo -e "${YELLOW}  ou démarrez Traefik manuellement depuis /opt/traefik${NC}"
fi

# ── Clonage du projet ─────────────────────────────────────────────────────────
echo ""
echo -e "${BLUE}[4/5] Récupération du projet depuis GitHub...${NC}"
if [ -d "/opt/residence/.git" ]; then
    echo "  Projet déjà présent — mise à jour..."
    cd /opt/residence
    git pull origin master
else
    git clone "$GITHUB_URL" /opt/residence
    cd /opt/residence
fi
echo -e "${GREEN}  OK : Code disponible dans /opt/residence${NC}"

# ── Fichier .env ──────────────────────────────────────────────────────────────
echo ""
echo -e "${BLUE}[5/5] Création du fichier .env et démarrage...${NC}"

cat > /opt/residence/.env <<EOF
SECRET_KEY=${SECRET_KEY}
DEBUG=False
ALLOWED_HOSTS=${DOMAIN}

DB_NAME=residence_db
DB_USER=root
DB_PASSWORD=${DB_PASSWORD}
DB_HOST=db
DB_PORT=3306

JWT_ACCESS_TOKEN_LIFETIME_MINUTES=60
JWT_REFRESH_TOKEN_LIFETIME_DAYS=7

CORS_ALLOW_ALL_ORIGINS=False
CORS_ALLOWED_ORIGINS=https://${DOMAIN}
CSRF_TRUSTED_ORIGINS=https://${DOMAIN}

MEDIA_URL=/media/
MEDIA_ROOT=media/

DOMAIN=${DOMAIN}
EOF

echo -e "${GREEN}  OK : .env créé${NC}"

cd /opt/residence
docker compose up -d --build

echo ""
echo "  Attente démarrage MySQL..."
sleep 20

echo "  Application des migrations Django..."
docker compose exec django python manage.py migrate --noinput

echo "  Création du compte administrateur..."
docker compose exec django python create_superuser.py

# ── Backup automatique ────────────────────────────────────────────────────────
chmod +x deploy/backup.sh
(crontab -l 2>/dev/null; echo "0 3 * * * /bin/bash /opt/residence/deploy/backup.sh") | crontab -
echo -e "${GREEN}  OK : Backup automatique configuré (3h00 chaque nuit)${NC}"

echo ""
echo -e "${GREEN}"
echo "  ======================================================"
echo "   INSTALLATION TERMINÉE AVEC SUCCÈS !"
echo "  ======================================================"
echo ""
echo "   URL de l'application : https://${DOMAIN}"
echo "   Interface admin      : https://${DOMAIN}/admin"
echo "   Login                : admin@residenceapp.local"
echo "   Mot de passe         : Admin@2024!"
echo ""
echo "   IMPORTANT : Changez le mot de passe à la 1ère connexion !"
echo ""
echo "   Pour les mises à jour futures :"
echo "     bash /opt/residence/deploy/update.sh"
echo -e "  ======================================================${NC}"
