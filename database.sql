-- ============================================================
--  MBROJTJA - Database Schema
--  MySQL 5.7+ / MariaDB 10.2+
-- ============================================================

CREATE DATABASE IF NOT EXISTS u177281879_rreziqet
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE u177281879_rreziqet;

-- ------------------------------------------------------------
-- Reports: both requests (type='request') and complaints (type='complaint')
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reports (
    id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    type          ENUM('request','complaint') NOT NULL,
    municipality  VARCHAR(100) NOT NULL,
    village       VARCHAR(100) NOT NULL DEFAULT 'Nuk ka',
    event_date    DATE,
    exact_location TEXT,
    street_name   VARCHAR(255),
    location_lat  DECIMAL(10,7),
    location_lng  DECIMAL(10,7),
    content       TEXT NOT NULL,
    created_date  VARCHAR(20)  COMMENT 'Localized date string shown in UI',
    created_time  VARCHAR(10)  COMMENT 'Localized time string shown in UI',
    created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_type        (type),
    INDEX idx_municipality (municipality),
    INDEX idx_created_at  (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- Chat messages
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS chat_messages (
    id            VARCHAR(64)  PRIMARY KEY,
    owner_id      VARCHAR(100) NOT NULL,
    author        VARCHAR(40)  NOT NULL DEFAULT 'Anonim',
    message_text  TEXT,
    time_display  VARCHAR(50),
    created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_owner      (owner_id),
    INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- Chat attachments: files stored as base64 data URLs (max ~2.5 MB each)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS chat_attachments (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    message_id  VARCHAR(64)  NOT NULL,
    file_name   VARCHAR(255),
    mime_type   VARCHAR(100),
    data_url    MEDIUMTEXT,
    FOREIGN KEY (message_id) REFERENCES chat_messages(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- Chat users: nickname + lock state per device (owner_id = UUID from browser)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS chat_users (
    owner_id          VARCHAR(100) PRIMARY KEY,
    nickname          VARCHAR(40)  NOT NULL,
    nick_locked_until DATETIME,
    created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
