CREATE DATABASE IF NOT EXISTS fms CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE fms;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  full_name VARCHAR(255) NOT NULL,
  role ENUM('user', 'admin') DEFAULT 'user',
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS login_credentials (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  last_login TIMESTAMP NULL,
  failed_attempts INT DEFAULT 0,
  locked_until TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS submitted_urls (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  url TEXT NOT NULL,
  normalized_url VARCHAR(2048) NOT NULL,
  domain VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_urls (user_id),
  INDEX idx_domain (domain)
);

CREATE TABLE IF NOT EXISTS scan_results (
  id INT AUTO_INCREMENT PRIMARY KEY,
  url_id INT NOT NULL,
  user_id INT NOT NULL,
  status ENUM('safe', 'suspicious', 'fraudulent') NOT NULL,
  fraud_score DECIMAL(5,2) NOT NULL,
  report_json JSON NOT NULL,
  scan_duration_ms INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (url_id) REFERENCES submitted_urls(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_scan_user (user_id),
  INDEX idx_scan_status (status)
);

CREATE TABLE IF NOT EXISTS fraud_scores (
  id INT AUTO_INCREMENT PRIMARY KEY,
  scan_id INT NOT NULL,
  heuristic_score DECIMAL(5,2),
  ml_score DECIMAL(5,2),
  reputation_score DECIMAL(5,2),
  ssl_score DECIMAL(5,2),
  keyword_score DECIMAL(5,2),
  pattern_score DECIMAL(5,2),
  blacklist_score DECIMAL(5,2),
  combined_score DECIMAL(5,2) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (scan_id) REFERENCES scan_results(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS url_status_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  url_id INT NOT NULL,
  previous_status ENUM('safe', 'suspicious', 'fraudulent') NULL,
  new_status ENUM('safe', 'suspicious', 'fraudulent') NOT NULL,
  fraud_score DECIMAL(5,2),
  changed_by INT,
  reason VARCHAR(500),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (url_id) REFERENCES submitted_urls(id) ON DELETE CASCADE,
  FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS admin_reports (
  id INT AUTO_INCREMENT PRIMARY KEY,
  admin_id INT NOT NULL,
  title VARCHAR(255) NOT NULL,
  report_type ENUM('daily', 'weekly', 'incident', 'summary') DEFAULT 'summary',
  content JSON NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (admin_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS alerts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  scan_id INT NULL,
  alert_type ENUM('fraud_detected', 'suspicious_url', 'system', 'admin') NOT NULL,
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  severity ENUM('low', 'medium', 'high', 'critical') DEFAULT 'medium',
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (scan_id) REFERENCES scan_results(id) ON DELETE SET NULL,
  INDEX idx_alerts_user (user_id, is_read)
);

CREATE TABLE IF NOT EXISTS api_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  method VARCHAR(10) NOT NULL,
  endpoint VARCHAR(500) NOT NULL,
  status_code INT,
  ip_address VARCHAR(45),
  user_agent VARCHAR(500),
  response_time_ms INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_api_logs_time (created_at)
);

CREATE TABLE IF NOT EXISTS user_activity_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  activity_type VARCHAR(100) NOT NULL,
  description TEXT,
  metadata JSON,
  ip_address VARCHAR(45),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_activity_user (user_id)
);
