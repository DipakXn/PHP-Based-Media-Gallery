-- SQL schema for Media Gallery

CREATE TABLE IF NOT EXISTS albums (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    created_date DATETIME NOT NULL
);

CREATE TABLE IF NOT EXISTS images (
    id INT AUTO_INCREMENT PRIMARY KEY,
    filename VARCHAR(255) NOT NULL,
    title VARCHAR(255) NOT NULL,
    album_id INT DEFAULT NULL,
    file_size INT NOT NULL,
    upload_date DATETIME NOT NULL,
    display_order INT DEFAULT 0,
    thumbnail_path VARCHAR(255) NOT NULL,
    full_path VARCHAR(255) NOT NULL,
    FOREIGN KEY (album_id) REFERENCES albums(id) ON DELETE SET NULL
);
