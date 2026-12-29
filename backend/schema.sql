-- Select the target MySQL database before running this script.
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120),
    email VARCHAR(190) UNIQUE,
    password VARCHAR(255),
    role VARCHAR(40)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS barcode_pdfs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    content MEDIUMBLOB NOT NULL,
    created TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS labels (
    deleted_at TIMESTAMP NULL DEFAULT NULL,
    deleted_by VARCHAR(120) NULL,
    id INT AUTO_INCREMENT PRIMARY KEY,
    created TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    code VARCHAR(30) UNIQUE,
    pdf_id INT,
    FOREIGN KEY (pdf_id) REFERENCES barcode_pdfs(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS products (
    deleted_at TIMESTAMP NULL DEFAULT NULL,
    deleted_by VARCHAR(120) NULL,
    cap VARCHAR(30) PRIMARY KEY,
    serial VARCHAR(150) UNIQUE,
    category VARCHAR(60),
    item_condition VARCHAR(20),
    name VARCHAR(180),
    location VARCHAR(150),
    price DECIMAL(12,2),
    tax DECIMAL(5,2),
    config JSON,
    received DATE,
    state VARCHAR(40)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS movements (
    deleted_at TIMESTAMP NULL DEFAULT NULL,
    deleted_by VARCHAR(120) NULL,
    deleted_with INT NULL,
    id INT AUTO_INCREMENT PRIMARY KEY,
    cap VARCHAR(30),
    kind VARCHAR(40),
    state VARCHAR(40),
    details JSON,
    worker INT,
    day DATE,
    FOREIGN KEY (cap) REFERENCES products(cap),
    FOREIGN KEY (worker) REFERENCES users(id)
) ENGINE=InnoDB;
