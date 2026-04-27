-- Script de création de la base de données ResidenceApp
-- Exécutez ce fichier avec : mysql -u root -p < create_db.sql

CREATE DATABASE IF NOT EXISTS residenceapp_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'residence_user'@'localhost' IDENTIFIED BY 'residence_pass';
GRANT ALL PRIVILEGES ON residenceapp_db.* TO 'residence_user'@'localhost';
FLUSH PRIVILEGES;

SELECT 'Base de données residenceapp_db créée avec succès.' AS message;
