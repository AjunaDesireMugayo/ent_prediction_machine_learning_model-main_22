CREATE DATABASE IF NOT EXISTS legalhub CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE legalhub;

CREATE TABLE IF NOT EXISTS posts (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    title VARCHAR(255) NOT NULL,
    category VARCHAR(100) NOT NULL,
    type VARCHAR(100) NOT NULL,
    summary TEXT NOT NULL,
    image TEXT NULL,
    pdf TEXT NULL,
    pdf_name VARCHAR(255) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    INDEX idx_posts_created_at (created_at),
    INDEX idx_posts_category (category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS users (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(190) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('user', 'admin') NOT NULL DEFAULT 'user',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS messages (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id INT UNSIGNED NOT NULL,
    subject VARCHAR(180) NOT NULL,
    body TEXT NOT NULL,
    status ENUM('unread', 'read') NOT NULL DEFAULT 'unread',
    read_at DATETIME NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    INDEX idx_messages_status (status),
    INDEX idx_messages_created_at (created_at),
    CONSTRAINT fk_messages_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

ALTER TABLE messages ADD COLUMN IF NOT EXISTS read_at DATETIME NULL;

ALTER TABLE users ADD COLUMN IF NOT EXISTS role ENUM('user', 'admin') NOT NULL DEFAULT 'user';

INSERT INTO users (name, email, password_hash, role)
SELECT 'LegalHub Administrator', 'admin@legalhub.local',
       '$2y$10$C5uChd7Ky1SJl7DYpTVpXe5nurdWvz3spC57NwQ2mX9IHzEnhW.r2', 'admin'
WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = 'admin@legalhub.local');

INSERT INTO posts (title, category, type, summary, image, created_at)
SELECT 'Land Ownership Dispute Ruling', 'Civil Law', 'Judgment',
       'A landmark judgment clarifying rights, transfer, and dispute resolution for property owners.',
    '../uploads/images/civic law 1.jpg', '2026-09-01'
WHERE NOT EXISTS (SELECT 1 FROM posts);

INSERT INTO posts (title, category, type, summary, image, created_at)
SELECT 'Criminal Procedure Review', 'Criminal Law', 'Article',
       'An overview of fair trial protections, evidence rules, and sentencing procedure in criminal matters.',
    '../uploads/images/criminal law.jfif', '2026-09-03'
WHERE (SELECT COUNT(*) FROM posts) = 1;

INSERT INTO posts (title, category, type, summary, image, created_at)
SELECT 'Constitutional Rights Update', 'Constitution', 'Notice',
       'Public notice on safeguards for constitutional remedies and protections for rights holders.',
    '../uploads/images/constitutional rights.jpg', '2026-09-05'
WHERE (SELECT COUNT(*) FROM posts) = 2;

INSERT INTO posts (title, category, type, summary, image, created_at)
SELECT 'Labour Contract Standards', 'Labour Law', 'Policy',
       'Guidance on employee protections, remuneration obligations, and contract fairness in practice.',
    '../uploads/images/labour law.jfif', '2026-09-07'
WHERE (SELECT COUNT(*) FROM posts) = 3;
